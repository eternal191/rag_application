# RAG AI Tutorial - JavaScript/Node.js

A comprehensive tutorial for building **Retrieval-Augmented Generation (RAG)** applications using JavaScript and Node.js. This project demonstrates the core concepts of RAG: document ingestion, vector embeddings, similarity search, and AI-powered question answering.

## 🧠 What is RAG?

**RAG (Retrieval-Augmented Generation)** combines information retrieval with AI text generation:

1. **Ingest**: Documents are split into chunks and converted to vector embeddings
2. **Store**: Embeddings are stored in a vector database for fast similarity search
3. **Retrieve**: When a user asks a question, find the most relevant document chunks
4. **Generate**: Use an AI model to answer the question based on retrieved context

## 🏗️ Architecture

```
User Question
    ↓
Embedding API (convert to vector)
    ↓
Vector Database (similarity search)
    ↓
Retrieved Context + Question
    ↓
Chat API (generate answer)
    ↓
Response to User
```

## 📁 Project Structure

```
learn_rag_ai/
├── src/
│   ├── server.js       # Express API server
│   ├── rag.js         # RAG pipeline (chunking, ingestion, Q&A)
│   ├── embedding.js   # Embedding API client
│   └── vectorstore.js # Qdrant vector database client
├── public/
│   ├── index.html     # Simple web UI
│   └── main.js        # Frontend JavaScript
├── scripts/
│   └── ingest.js      # Bulk ingestion CLI tool
├── docker-compose.yml # Qdrant database
├── package.json       # Dependencies and scripts
└── .env.example       # Configuration template
```

## 🚀 Quick Start

### 1. Prerequisites

- **Node.js** 18+ and **npm**
- **Docker** and **Docker Compose**
- **API Keys** for embedding and chat models (e.g., OpenAI)

### 2. Install Dependencies

```bash
npm install
```

### 3. Start Vector Database

```bash
# Start Qdrant in Docker
docker-compose up -d

# Verify it's running
curl http://localhost:6333/collections
```

### 4. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` with your API credentials:

```env
# For OpenAI
EMBEDDING_API_URL=https://api.openai.com/v1/embeddings
EMBEDDING_MODEL=text-embedding-3-small
EMBEDDING_API_KEY=sk-your-openai-key

CHAT_API_URL=https://api.openai.com/v1/chat/completions  
CHAT_MODEL=gpt-4o-mini
CHAT_API_KEY=sk-your-openai-key

# Vector database (default values work with docker-compose)
QDRANT_URL=http://localhost:6333
QDRANT_COLLECTION=rag_tutorial
EMBEDDING_DIM=1536
```

### 5. Run the Application

```bash
# Start the server
npm start

# Or with auto-reload for development
npm run dev
```

Visit **http://localhost:3000** to use the web interface.

## 📚 How It Works

### Vector Embeddings

Text is converted into high-dimensional vectors (embeddings) that capture semantic meaning. Similar texts have similar vectors, enabling semantic search.

```javascript
// src/embedding.js
export async function embedTexts(texts) {
  const body = {
    model: EMBEDDING_MODEL,
    input: texts, // Array of text strings
  };
  
  const res = await fetch(EMBEDDING_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${EMBEDDING_API_KEY}`,
    },
    body: JSON.stringify(body),
  });
  
  const json = await res.json();
  return json.data.map(d => d.embedding); // Array of vectors
}
```

### Text Chunking

Long documents are split into smaller chunks with overlap to improve retrieval quality:

```javascript
// src/rag.js
export function chunkText(text, opts = {}) {
  const {
    chunkSize = 800,   // Characters per chunk
    chunkOverlap = 160 // Overlap between adjacent chunks
  } = opts;

  const chunks = [];
  let start = 0;
  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length);
    chunks.push(text.slice(start, end));
    if (end === text.length) break;
    start = end - chunkOverlap; // Move back for overlap
  }
  return chunks;
}
```

### Vector Search

Qdrant performs fast cosine similarity search to find relevant chunks:

```javascript
// src/vectorstore.js  
export async function searchSimilar(embedding, topK = 5) {
  const results = await qdrant.search(QDRANT_COLLECTION, {
    vector: embedding,      // Query vector
    limit: topK,           // Number of results
    with_payload: true,    // Include stored text
    score_threshold: 0.2,  // Minimum similarity score
  });
  
  return results.map(r => ({
    score: r.score,
    content: r.payload.content,
    metadata: r.payload.meta
  }));
}
```

### RAG Pipeline

The complete RAG process combines all components:

```javascript
// src/rag.js
export async function answerQuestion(question, options = {}) {
  const { topK = 5 } = options;
  
  // 1. Convert question to embedding
  const [qEmbedding] = await embedTexts([question]);
  
  // 2. Find similar document chunks
  const hits = await searchSimilar(qEmbedding, topK);
  
  // 3. Build prompt with context
  const contextText = hits.map((c, idx) => 
    `Source ${idx + 1}:\n${c.content}`
  ).join('\n\n');
  
  const prompt = `Use only the sources to answer the question.
Sources:
${contextText}

Question: ${question}
Answer:`;
  
  // 4. Generate answer using chat API
  const answer = await generateAnswer(prompt);
  
  return { answer, sources: hits };
}
```

## 🔧 API Endpoints

### POST /api/ingest

Ingest documents into the vector database:

```bash
curl -X POST http://localhost:3000/api/ingest \
  -H "Content-Type: application/json" \
  -d '{
    "texts": [
      {
        "id": "doc1", 
        "content": "Your document text here...",
        "metadata": {"source": "manual"}
      }
    ]
  }'
```

### POST /api/query

Ask questions about ingested documents:

```bash
curl -X POST http://localhost:3000/api/query \
  -H "Content-Type: application/json" \
  -d '{
    "query": "What is the main topic?",
    "topK": 3
  }'
```

## 📊 Bulk Ingestion

For large datasets, use the CLI ingestion script:

```bash
# Create a data directory with .txt files
mkdir data
echo "Sample document content..." > data/doc1.txt

# Ingest all .txt files
npm run ingest
```

## 🛠️ Advanced Configuration

### Embedding Models

Different models have different dimensions:

- **OpenAI text-embedding-3-small**: 1536 dimensions
- **OpenAI text-embedding-3-large**: 3072 dimensions  
- **Sentence Transformers**: 384-1024 dimensions

Update `EMBEDDING_DIM` in `.env` to match your model.

### Chunking Strategy

Experiment with chunk size and overlap:

```javascript
// Larger chunks: more context, but less precise retrieval
chunkText(text, { chunkSize: 1200, chunkOverlap: 200 });

// Smaller chunks: more precise, but less context
chunkText(text, { chunkSize: 400, chunkOverlap: 80 });
```

### Search Tuning

Adjust similarity thresholds and result counts:

```javascript
// More selective (higher quality, fewer results)
searchSimilar(embedding, 3, null, 0.3);

// More inclusive (more results, potentially lower quality)  
searchSimilar(embedding, 10, null, 0.1);
```

## 🔍 Key Learning Concepts

1. **Semantic Search**: Vector embeddings enable meaning-based search vs keyword matching
2. **Chunking Strategy**: Balance between context size and retrieval precision
3. **Embedding APIs**: How to work with OpenAI-compatible embedding services
4. **Vector Databases**: Using Qdrant for storage and similarity search
5. **Prompt Engineering**: Crafting effective prompts for RAG responses
6. **API Design**: Building clean REST endpoints for ingestion and querying

## 🚧 Next Steps

- **Add PDF support** using libraries like `pdf2pic` or `pdf-parse`
- **Implement hybrid search** combining vector similarity and keyword matching
- **Add authentication** and user-specific collections
- **Experiment with reranking** models to improve result ordering
- **Build a chat interface** for conversational RAG
- **Add evaluation metrics** to measure RAG quality

## 🐛 Troubleshooting

### Qdrant Connection Issues

```bash
# Check if Qdrant is running
docker ps | grep qdrant

# View Qdrant logs
docker-compose logs qdrant
```

### Embedding API Errors

- Verify API keys in `.env`
- Check API rate limits and quotas
- Ensure model names are correct

### Memory Issues

- Reduce batch sizes in `ingestRawTexts()`
- Use smaller embedding models
- Implement request queuing for large datasets

This tutorial provides a solid foundation for understanding and building RAG applications. Experiment with different configurations and extend the functionality based on your specific use case!