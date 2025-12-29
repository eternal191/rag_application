// RAG utilities: simple text chunking, retrieval, and answer generation
import { randomUUID } from 'node:crypto';
import { embedTexts } from './embedding.js';
import { ensureCollection, upsertDocuments, searchSimilar } from './vectorstore.js';

const CHAT_API_URL = process.env.CHAT_API_URL;     // e.g., https://api.openai.com/v1/chat/completions
const CHAT_MODEL = process.env.CHAT_MODEL;         // e.g., gpt-4o-mini, gpt-4.1-mini, etc.
const CHAT_API_KEY = process.env.CHAT_API_KEY;

// --- Chunking ---
// Split long text into overlapping chunks to improve retrieval quality.
export function chunkText(text, opts = {}) {
  const {
    chunkSize = 800,   // characters per chunk
    chunkOverlap = 160 // overlap between chunks
  } = opts;

  const chunks = [];
  let start = 0;
  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length);
    const chunk = text.slice(start, end);
    chunks.push(chunk);
    if (end === text.length) break;
    start = end - chunkOverlap;
    if (start < 0) start = 0;
  }
  return chunks;
}

// Ingest raw texts by chunking + embedding + upsert to Qdrant
export async function ingestRawTexts(textEntries) {
  // textEntries: [{ id?, content: string, metadata?: object }]
  await ensureCollection();

  // 1) Expand to chunks
  const allChunks = [];
  for (const entry of textEntries) {
    const chunks = chunkText(entry.content);
    for (let i = 0; i < chunks.length; i++) {
      allChunks.push({
        id: randomUUID(),
        content: chunks[i],
        metadata: { 
          ...(entry.metadata || {}), 
          chunk_index: i,
          original_id: entry.id || 'doc'
        },
      });
    }
  }

  // 2) Embed in batches to avoid oversized requests
  const BATCH = 64;
  const toUpsert = [];
  for (let i = 0; i < allChunks.length; i += BATCH) {
    const batch = allChunks.slice(i, i + BATCH);
    const embeddings = await embedTexts(batch.map(b => b.content));
    for (let j = 0; j < batch.length; j++) {
      toUpsert.push({ ...batch[j], embedding: embeddings[j] });
    }
  }

  // 3) Upsert
  await upsertDocuments(toUpsert);
  return { chunksAdded: toUpsert.length };
}

// Build a single prompt string from retrieved chunks and the user question
function buildPrompt(question, contexts) {
  const contextText = contexts.map((c, idx) => `Source ${idx + 1}:\n${c.content}`).join('\n\n');
  return `You are a helpful assistant. Use only the information in the sources to answer. If unsure, say you don't know.\n\nSources:\n${contextText}\n\nQuestion: ${question}\nAnswer:`;
}

// Generate an answer using a chat-completions style API
async function generateAnswer(prompt) {
  const body = {
    model: CHAT_MODEL,
    messages: [
      { role: 'system', content: 'You are a cautious, accurate assistant.' },
      { role: 'user', content: prompt },
    ],
    temperature: 0.2,
  };

  const res = await fetch(CHAT_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': CHAT_API_KEY ? `Bearer ${CHAT_API_KEY}` : undefined,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Chat request failed: ${res.status} ${err}`);
  }

  const json = await res.json();
  // OpenAI-compatible shape: choices[0].message.content
  return json.choices?.[0]?.message?.content || '';
}

// Main RAG entrypoint: given a user question, retrieve topK similar chunks, construct a prompt, and generate an answer
export async function answerQuestion(question, options = {}) {
  const { topK = 5 } = options;
  // 1) Embed the question
  const [qEmbedding] = await embedTexts([question]);
  // 2) Retrieve
  const hits = await searchSimilar(qEmbedding, topK);
  // 3) Build prompt
  const prompt = buildPrompt(question, hits);
  // 4) Generate
  const answer = await generateAnswer(prompt);
  return { answer, sources: hits };
}
