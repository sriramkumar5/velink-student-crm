import hashlib
import json
import os
import time
import uuid
from collections import defaultdict
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User
from ..auth import get_current_user, require_roles
from .config import (
    UPLOAD_DIR,
    MAX_FILE_SIZE_BYTES,
    ALLOWED_EXTENSIONS,
    AI_MAX_HISTORY_MESSAGES,
    AI_RATE_LIMIT,
)
from .models import KnowledgeDocument, KnowledgeFAQ, AIConversation, AIMessage
from .document_loader import extract_pages, chunk_pages
from .vector_store import upsert_chunks, delete_by_source_key
from .rag_service import generate_embeddings, generate_rag_answer

router = APIRouter(prefix="/api/ai", tags=["AI Student Assistant"])

_rate_buckets = defaultdict(list)


def _check_rate_limit(user_id: int):
    now = time.time()
    window = [t for t in _rate_buckets[user_id] if now - t < 60]
    if len(window) >= AI_RATE_LIMIT:
        raise HTTPException(status_code=429, detail="Rate limit exceeded. Please wait a minute.")
    window.append(now)
    _rate_buckets[user_id] = window


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1500)
    conversation_id: Optional[str] = None


class SourceOut(BaseModel):
    document_name: str
    page: int


class ChatResponse(BaseModel):
    conversation_id: str
    answer: str
    sources: List[SourceOut]
    retrieval_status: str


class FAQCreate(BaseModel):
    question: str = Field(min_length=3, max_length=500)
    answer: str = Field(min_length=3)
    category: str = Field(default="FAQ", max_length=100)


# -------------------- Chat & Conversations --------------------
@router.post("/chat", response_model=ChatResponse)
async def ai_chat(
    payload: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _check_rate_limit(current_user.id)
    question = payload.message.strip()
    if not question:
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    if payload.conversation_id:
        conv = (
            db.query(AIConversation)
            .filter(AIConversation.id == payload.conversation_id, AIConversation.user_id == current_user.id)
            .first()
        )
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found.")
    else:
        conv = AIConversation(
            id=str(uuid.uuid4()),
            user_id=current_user.id,
            title=question[:80],
        )
        db.add(conv)
        db.flush()

    prev_msgs = (
        db.query(AIMessage)
        .filter(AIMessage.conversation_id == conv.id)
        .order_by(AIMessage.created_at.desc())
        .limit(AI_MAX_HISTORY_MESSAGES)
        .all()
    )
    history = [{"role": m.role, "content": m.content} for m in reversed(prev_msgs)]

    answer, sources, status_str = await generate_rag_answer(question, history)

    db.add(AIMessage(conversation_id=conv.id, role="user", content=question))
    db.add(
        AIMessage(
            conversation_id=conv.id,
            role="assistant",
            content=answer,
            sources_json=json.dumps(sources),
        )
    )
    db.commit()

    return {
        "conversation_id": conv.id,
        "answer": answer,
        "sources": sources,
        "retrieval_status": status_str,
    }


@router.get("/conversations")
def list_conversations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    convs = (
        db.query(AIConversation)
        .filter(AIConversation.user_id == current_user.id)
        .order_by(AIConversation.updated_at.desc())
        .all()
    )
    return {
        "conversations": [
            {"id": c.id, "title": c.title, "created_at": c.created_at.isoformat()}
            for c in convs
        ]
    }


@router.get("/conversations/{conversation_id}")
def get_conversation(
    conversation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    conv = (
        db.query(AIConversation)
        .filter(AIConversation.id == conversation_id, AIConversation.user_id == current_user.id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    msgs = (
        db.query(AIMessage)
        .filter(AIMessage.conversation_id == conv.id)
        .order_by(AIMessage.created_at.asc())
        .all()
    )
    return {
        "id": conv.id,
        "title": conv.title,
        "messages": [
            {
                "id": m.id,
                "role": m.role,
                "content": m.content,
                "sources": json.loads(m.sources_json) if m.sources_json else [],
                "created_at": m.created_at.isoformat(),
            }
            for m in msgs
        ],
    }


@router.delete("/conversations/{conversation_id}")
def delete_conversation(
    conversation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    conv = (
        db.query(AIConversation)
        .filter(AIConversation.id == conversation_id, AIConversation.user_id == current_user.id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    db.delete(conv)
    db.commit()
    return {"message": "Conversation deleted."}


# -------------------- Admin Knowledge Base --------------------
@router.post("/knowledge/upload", status_code=201)
async def upload_document(
    file: UploadFile = File(...),
    category: str = Form(default="General"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin"])),
):
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Unsupported file type '{ext}'. Allowed: PDF, TXT, DOCX.")

    content = await file.read()
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(content) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(status_code=400, detail="File exceeds 10 MB limit.")

    file_hash = hashlib.sha256(content).hexdigest()
    if db.query(KnowledgeDocument).filter(KnowledgeDocument.file_hash == file_hash).first():
        raise HTTPException(status_code=409, detail="This document has already been uploaded and indexed.")

    os.makedirs(UPLOAD_DIR, exist_ok=True)
    safe_name = f"{uuid.uuid4().hex}_{os.path.basename(file.filename)}"
    file_path = os.path.join(UPLOAD_DIR, safe_name)
    with open(file_path, "wb") as f:
        f.write(content)

    doc = KnowledgeDocument(
        document_name=os.path.basename(file.filename),
        category=category,
        file_path=file_path,
        file_hash=file_hash,
        status="Processing",
        uploaded_by_id=current_user.id,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    try:
        pages = extract_pages(file_path)
        chunks = chunk_pages(pages)
        if not chunks:
            doc.status = "Failed"
            db.commit()
            raise HTTPException(status_code=400, detail="No readable text found in document.")

        embeddings = await generate_embeddings([c["text"] for c in chunks])
        source_key = f"doc_{doc.id}"
        ids = [f"{source_key}_chunk_{i}" for i in range(len(chunks))]
        metas = [
            {"source_key": source_key, "document_name": doc.document_name, "category": doc.category, "page": c["page"]}
            for c in chunks
        ]
        upsert_chunks(ids=ids, embeddings=embeddings, documents=[c["text"] for c in chunks], metadatas=metas)
        doc.status = "Indexed"
        doc.chunk_count = len(chunks)
        db.commit()
    except HTTPException:
        raise
    except Exception as exc:
        doc.status = "Failed"
        db.commit()
        raise HTTPException(status_code=503, detail=f"Indexing failed: {exc}")

    return {"id": doc.id, "document_name": doc.document_name, "status": doc.status, "chunk_count": doc.chunk_count}


@router.get("/knowledge/documents")
def list_documents(
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["admin"])),
):
    docs = db.query(KnowledgeDocument).order_by(KnowledgeDocument.uploaded_at.desc()).all()
    if search:
        s = search.lower()
        docs = [d for d in docs if s in d.document_name.lower() or s in d.category.lower()]
    return {
        "documents": [
            {
                "id": d.id,
                "document_name": d.document_name,
                "category": d.category,
                "status": d.status,
                "chunk_count": d.chunk_count,
                "uploaded_at": d.uploaded_at.isoformat(),
            }
            for d in docs
        ]
    }


@router.post("/knowledge/documents/{document_id}/reindex")
async def reindex_document(
    document_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["admin"])),
):
    doc = db.query(KnowledgeDocument).filter(KnowledgeDocument.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    source_key = f"doc_{doc.id}"
    delete_by_source_key(source_key)

    pages = extract_pages(doc.file_path)
    chunks = chunk_pages(pages)
    embeddings = await generate_embeddings([c["text"] for c in chunks])
    ids = [f"{source_key}_chunk_{i}" for i in range(len(chunks))]
    metas = [
        {"source_key": source_key, "document_name": doc.document_name, "category": doc.category, "page": c["page"]}
        for c in chunks
    ]
    upsert_chunks(ids=ids, embeddings=embeddings, documents=[c["text"] for c in chunks], metadatas=metas)
    doc.status = "Indexed"
    doc.chunk_count = len(chunks)
    db.commit()
    return {"message": "Document re-indexed.", "chunk_count": doc.chunk_count}


@router.delete("/knowledge/documents/{document_id}")
def delete_document(
    document_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["admin"])),
):
    doc = db.query(KnowledgeDocument).filter(KnowledgeDocument.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    delete_by_source_key(f"doc_{doc.id}")
    if os.path.exists(doc.file_path):
        try:
            os.remove(doc.file_path)
        except OSError:
            pass
    db.delete(doc)
    db.commit()
    return {"message": "Document and vectors deleted."}


@router.get("/knowledge/faqs")
def list_faqs(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["admin"])),
):
    faqs = db.query(KnowledgeFAQ).order_by(KnowledgeFAQ.updated_at.desc()).all()
    return {
        "faqs": [
            {"id": f.id, "question": f.question, "answer": f.answer, "category": f.category}
            for f in faqs
        ]
    }


@router.post("/knowledge/faqs", status_code=201)
async def create_faq(
    payload: FAQCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin"])),
):
    faq = KnowledgeFAQ(
        question=payload.question.strip(),
        answer=payload.answer.strip(),
        category=payload.category.strip(),
        created_by_id=current_user.id,
    )
    db.add(faq)
    db.commit()
    db.refresh(faq)

    text = f"FAQ Question: {faq.question}\nAnswer: {faq.answer}"
    emb = (await generate_embeddings([text]))[0]
    source_key = f"faq_{faq.id}"
    upsert_chunks(
        ids=[f"{source_key}_0"],
        embeddings=[emb],
        documents=[text],
        metadatas=[{"source_key": source_key, "document_name": f"FAQ: {faq.category}", "category": faq.category, "page": 1}],
    )
    return {"id": faq.id, "message": "FAQ created and indexed."}


@router.put("/knowledge/faqs/{faq_id}")
async def update_faq(
    faq_id: int,
    payload: FAQCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["admin"])),
):
    faq = db.query(KnowledgeFAQ).filter(KnowledgeFAQ.id == faq_id).first()
    if not faq:
        raise HTTPException(status_code=404, detail="FAQ not found.")
    faq.question = payload.question.strip()
    faq.answer = payload.answer.strip()
    faq.category = payload.category.strip()
    db.commit()

    text = f"FAQ Question: {faq.question}\nAnswer: {faq.answer}"
    emb = (await generate_embeddings([text]))[0]
    source_key = f"faq_{faq.id}"
    upsert_chunks(
        ids=[f"{source_key}_0"],
        embeddings=[emb],
        documents=[text],
        metadatas=[{"source_key": source_key, "document_name": f"FAQ: {faq.category}", "category": faq.category, "page": 1}],
    )
    return {"message": "FAQ updated and re-indexed."}


@router.delete("/knowledge/faqs/{faq_id}")
def delete_faq(
    faq_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["admin"])),
):
    faq = db.query(KnowledgeFAQ).filter(KnowledgeFAQ.id == faq_id).first()
    if not faq:
        raise HTTPException(status_code=404, detail="FAQ not found.")
    delete_by_source_key(f"faq_{faq.id}")
    db.delete(faq)
    db.commit()
    return {"message": "FAQ deleted."}
