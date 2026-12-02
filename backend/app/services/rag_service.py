import os
import hashlib
import numpy as np
from typing import List, Dict, Any, Optional
import pypdf
import chromadb
from chromadb.config import Settings as ChromaSettings
from chromadb.api.types import Documents, EmbeddingFunction, Embeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter
from backend.app.core.config import settings

class ResilientEmbeddingFunction(EmbeddingFunction[Documents]):
    def __init__(self, dim: int = 384):
        self.dim = dim

    def name(self) -> str:
        return "resilient_embedding"

    def get_config(self) -> Dict[str, Any]:
        return {"dim": self.dim}

    def __call__(self, input: Documents) -> Embeddings:
        embeddings: List[List[float]] = []
        for text in input:
            vec = np.zeros(self.dim, dtype=np.float32)
            words = text.lower().split()
            if not words:
                embeddings.append(vec.tolist())
                continue
            for word in words:
                h = int(hashlib.sha256(word.encode('utf-8')).hexdigest(), 16)
                idx = h % self.dim
                sign = 1.0 if (h >> 8) % 2 == 0 else -1.0
                vec[idx] += sign * (1.0 + 0.1 * min(len(word), 10))
            
            norm = np.linalg.norm(vec)
            if norm > 0:
                vec = vec / norm
            embeddings.append(vec.tolist())
        return embeddings

class RAGService:
    def __init__(self):
        self._client = None
        self._embedding_fn = None
        self._text_splitter = None

    @property
    def client(self):
        if self._client is None:
            os.makedirs(settings.CHROMA_PERSIST_DIRECTORY, exist_ok=True)
            self._client = chromadb.PersistentClient(
                path=settings.CHROMA_PERSIST_DIRECTORY,
                settings=ChromaSettings(anonymized_telemetry=False)
            )
        return self._client

    @property
    def embedding_fn(self):
        if self._embedding_fn is None:
            self._embedding_fn = ResilientEmbeddingFunction(dim=384)
        return self._embedding_fn

    @property
    def text_splitter(self):
        if self._text_splitter is None:
            self._text_splitter = RecursiveCharacterTextSplitter(
                chunk_size=700,
                chunk_overlap=120,
                separators=["\n\n", "\n", ". ", " ", ""]
            )
        return self._text_splitter

    def get_or_create_collection(self, course_id: int):
        collection_name = f"course_{course_id}"
        return self.client.get_or_create_collection(
            name=collection_name,
            embedding_function=self.embedding_fn,
            metadata={"course_id": str(course_id)}
        )

    def process_and_index_pdf(
        self,
        file_path: str,
        course_id: int,
        topic_id: Optional[int] = None,
        file_name: Optional[str] = None
    ) -> Dict[str, Any]:
        if not os.path.exists(file_path):
            raise FileNotFoundError(f"File not found: {file_path}")

        reader = pypdf.PdfReader(file_path)
        extracted_pages: List[Dict[str, Any]] = []

        for page_idx, page in enumerate(reader.pages):
            text = page.extract_text() or ""
            if text.strip():
                extracted_pages.append({
                    "page_number": page_idx + 1,
                    "text": text.strip()
                })

        if not extracted_pages:
            raise ValueError("The uploaded PDF does not contain extractable text.")

        collection = self.get_or_create_collection(course_id)
        
        all_chunks: List[str] = []
        all_metadatas: List[Dict[str, Any]] = []
        all_ids: List[str] = []

        display_name = file_name or os.path.basename(file_path)

        for page_data in extracted_pages:
            page_text = page_data["text"]
            page_num = page_data["page_number"]
            chunks = self.text_splitter.split_text(page_text)

            for c_idx, chunk in enumerate(chunks):
                chunk_id = f"doc_{hashlib.md5(display_name.encode()).hexdigest()[:8]}_p{page_num}_c{c_idx}"
                all_chunks.append(chunk)
                all_ids.append(chunk_id)
                all_metadatas.append({
                    "course_id": int(course_id),
                    "topic_id": int(topic_id) if topic_id else -1,
                    "file_name": display_name,
                    "page": int(page_num),
                    "chunk_index": int(c_idx)
                })

        batch_size = 50
        for i in range(0, len(all_chunks), batch_size):
            collection.upsert(
                documents=all_chunks[i:i + batch_size],
                metadatas=all_metadatas[i:i + batch_size],
                ids=all_ids[i:i + batch_size]
            )

        return {
            "file_name": display_name,
            "total_pages": len(reader.pages),
            "chunks_indexed": len(all_chunks),
            "collection_name": f"course_{course_id}"
        }

    def query_context(
        self,
        course_id: int,
        query: str,
        top_k: int = 4,
        topic_id: Optional[int] = None
    ) -> List[Dict[str, Any]]:
        try:
            collection = self.get_or_create_collection(course_id)
            where_filter = None
            if topic_id:
                where_filter = {"topic_id": int(topic_id)}

            results = collection.query(
                query_texts=[query],
                n_results=top_k,
                where=where_filter
            )

            context_items: List[Dict[str, Any]] = []
            if results and results.get("documents") and len(results["documents"]) > 0:
                docs = results["documents"][0]
                metas = results["metadatas"][0] if results.get("metadatas") else []
                distances = results["distances"][0] if results.get("distances") else []

                for i, doc in enumerate(docs):
                    meta = metas[i] if i < len(metas) else {}
                    dist = distances[i] if i < len(distances) else 0.0
                    context_items.append({
                        "content": doc,
                        "file_name": meta.get("file_name", "Course Document"),
                        "page": meta.get("page", 1),
                        "relevance_score": round(1.0 - (float(dist) if dist else 0.0), 3)
                    })

            return context_items
        except Exception as e:
            print(f"[RAG Warning] Query context error: {e}")
            return []

rag_service = RAGService()
