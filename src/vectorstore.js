// Minimal Qdrant helper thin-layer for upsert and search
// Uses @qdrant/qdrant-js client. Make sure Qdrant is running (docker-compose up -d)
import { QdrantClient } from '@qdrant/qdrant-js';
import { randomUUID } from 'node:crypto';

const QDRANT_URL = process.env.QDRANT_URL || 'http://localhost:6333';
const QDRANT_API_KEY = process.env.QDRANT_API_KEY || undefined; // optional
const QDRANT_COLLECTION = process.env.QDRANT_COLLECTION || 'rag_tutorial';
const EMBEDDING_DIM = Number(process.env.EMBEDDING_DIM || 1536);

// Create a single client instance
export const qdrant = new QdrantClient({ url: QDRANT_URL, apiKey: QDRANT_API_KEY });

// Ensure collection exists with cosine similarity
export async function ensureCollection() {
  const collections = await qdrant.getCollections();
  const exists = (collections?.collections || []).some(c => c.name === QDRANT_COLLECTION);
  if (!exists) {
    await qdrant.createCollection(QDRANT_COLLECTION, {
      vectors: { size: EMBEDDING_DIM, distance: 'Cosine' },
    });
  }
}

// Upsert an array of items: [{id?, content, embedding, metadata?}]
export async function upsertDocuments(items) {
  // Map to Qdrant points
  const points = items.map((it) => ({
    id: it.id || randomUUID(),
    vector: it.embedding,
    payload: {
      content: it.content,
      meta: it.metadata || {},
    },
  }));

  await qdrant.upsert(QDRANT_COLLECTION, { points });
  return points.map(p => ({ id: p.id, ...p.payload }));
}

// Similarity search with optional filter; returns top-k scored payloads
export async function searchSimilar(embedding, topK = 5, filter) {
  const results = await qdrant.search(QDRANT_COLLECTION, {
    vector: embedding,
    limit: topK,
    filter,
    with_payload: true,
    with_vectors: false,
    score_threshold: undefined, // you can set e.g., 0.2 to drop weak matches
  });
  return results.map(r => ({ score: r.score, id: r.id, ...r.payload }));
}
