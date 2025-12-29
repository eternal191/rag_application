import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { ingestRawTexts, answerQuestion } from './rag.js';
import { ensureCollection } from './vectorstore.js';

const PORT = Number(process.env.PORT || 3000);

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.static('public'));

app.get('/api/health', async (req, res) => {
  try {
    await ensureCollection();
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e) });
  }
});

// Ingest endpoint: POST { texts: [{ id?, content, metadata? }] }
app.post('/api/ingest', async (req, res) => {
  try {
    const texts = req.body.texts || [];
    if (!Array.isArray(texts) || texts.length === 0) {
      return res.status(400).json({ error: 'texts must be a non-empty array' });
    }
    const result = await ingestRawTexts(texts);
    res.json(result);
  } catch (e) {
    console.error('Ingest error:', e);
    console.error('Stack trace:', e.stack);
    res.status(500).json({ error: String(e), details: e.message });
  }
});

// Query endpoint: POST { query: string, topK? }
app.post('/api/query', async (req, res) => {
  try {
    const { query, topK } = req.body || {};
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ error: 'query (string) is required' });
    }
    const result = await answerQuestion(query, { topK });
    res.json(result);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: String(e) });
  }
});

app.listen(PORT, () => {
  console.log(`[server] listening on http://localhost:${PORT}`);
});
