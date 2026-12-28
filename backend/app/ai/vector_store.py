import os
from typing import List, Dict
import chromadb
from .config import CHROMA_PERSIST_DIRECTORY

os.makedirs(CHROMA_PERSIST_DIRECTORY, exist_ok=True)

_client = chromadb.PersistentClient(path=CHROMA_PERSIST_DIRECTORY)
_collection = _client.get_or_create_collection(
    name="velink_knowledge_base",
    metadata={"hnsw:space": "cosine"},
)


def upsert_chunks(
    ids: List[str],
    embeddings: List[List[float]],
    documents: List[str],
    metadatas: List[Dict],
):
    if not ids:
        return
    _collection.upsert(
        ids=ids,
        embeddings=embeddings,
        documents=documents,
        metadatas=metadatas,
    )


def delete_by_source_key(source_key: str):
    try:
        _collection.delete(where={"source_key": source_key})
    except Exception:
        pass


def query_vectors(query_embedding: List[float], top_k: int = 5) -> List[Dict]:
    count = _collection.count()
    if count == 0:
        return []
    n_results = min(top_k, count)
    res = _collection.query(
        query_embeddings=[query_embedding],
        n_results=n_results,
        include=["documents", "metadatas", "distances"],
    )
    docs = res.get("documents", [[]])[0]
    metas = res.get("metadatas", [[]])[0]
    dists = res.get("distances", [[]])[0]

    hits = []
    for doc, meta, dist in zip(docs, metas, dists):
        similarity = max(0.0, 1.0 - float(dist))
        hits.append({"text": doc, "metadata": meta, "similarity": similarity})
    return hits
