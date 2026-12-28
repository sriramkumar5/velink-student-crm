import os
import re
from typing import List, Dict
from pypdf import PdfReader
from docx import Document as DocxDocument


def clean_text(text: str) -> str:
    text = re.sub(r"\s+", " ", text or "")
    return text.strip()


def extract_pages(file_path: str) -> List[Dict]:
    ext = os.path.splitext(file_path)[1].lower()
    pages = []

    if ext == ".pdf":
        reader = PdfReader(file_path)
        for idx, page in enumerate(reader.pages, start=1):
            txt = clean_text(page.extract_text() or "")
            if txt:
                pages.append({"page": idx, "text": txt})
    elif ext == ".docx":
        doc = DocxDocument(file_path)
        full = clean_text("\n".join(p.text for p in doc.paragraphs if p.text.strip()))
        if full:
            pages.append({"page": 1, "text": full})
    elif ext == ".txt":
        with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
            txt = clean_text(f.read())
            if txt:
                pages.append({"page": 1, "text": txt})
    else:
        raise ValueError(f"Unsupported file extension: {ext}")

    return pages


def chunk_pages(pages: List[Dict], chunk_size: int = 700, overlap: int = 120) -> List[Dict]:
    chunks = []
    for p in pages:
        text = p["text"]
        page_num = p["page"]
        start = 0
        while start < len(text):
            end = start + chunk_size
            piece = text[start:end].strip()
            if piece:
                chunks.append({"page": page_num, "text": piece})
            if end >= len(text):
                break
            start = max(0, end - overlap)
    return chunks
