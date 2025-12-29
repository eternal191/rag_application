// A tiny wrapper around an OpenAI-compatible embeddings endpoint using fetch
// This keeps provider details out of app logic. Works with OpenAI or any compatible service.

const EMBEDDING_API_URL = process.env.EMBEDDING_API_URL; // e.g., https://api.openai.com/v1/embeddings
const EMBEDDING_MODEL = process.env.EMBEDDING_MODEL;     // e.g., text-embedding-3-small (1536 dims)
const EMBEDDING_API_KEY = process.env.EMBEDDING_API_KEY; // your provider key

if (!EMBEDDING_API_URL || !EMBEDDING_MODEL) {
  console.warn('[embedding] EMBEDDING_API_URL and EMBEDDING_MODEL should be set.');
}

// Given an array of strings, returns an array of float[] embeddings in the same order
export async function embedTexts(texts) {
  // The request body matches the common OpenAI-compatible schema.
  const body = {
    model: EMBEDDING_MODEL,
    input: texts,
  };

  const res = await fetch(EMBEDDING_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': EMBEDDING_API_KEY ? `Bearer ${EMBEDDING_API_KEY}` : undefined,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Embedding request failed: ${res.status} ${err}`);
  }

  const json = await res.json();
  // Most providers return { data: [{ embedding: [...] }, ...] }
  return json.data.map(d => d.embedding);
}
