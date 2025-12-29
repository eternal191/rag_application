// CLI ingestion script: reads all .txt files under ./data and ingests them
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { ingestRawTexts } from '../src/rag.js';

async function readAllTxt(dir) {
  const entries = await fs.promises.readdir(dir, { withFileTypes: true });
  const texts = [];
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      const nested = await readAllTxt(p);
      texts.push(...nested);
    } else if (e.isFile() && p.endsWith('.txt')) {
      const content = await fs.promises.readFile(p, 'utf8');
      texts.push({ id: path.basename(p), content, metadata: { path: p } });
    }
  }
  return texts;
}

async function main() {
  const dataDir = path.resolve('data');
  if (!fs.existsSync(dataDir)) {
    console.error('No data directory found. Create a ./data folder with .txt files to ingest.');
    process.exit(1);
  }
  const texts = await readAllTxt(dataDir);
  console.log(`[ingest] Found ${texts.length} .txt files`);
  const result = await ingestRawTexts(texts);
  console.log(`[ingest] ${result.chunksAdded} chunks added.`);
}

main().catch(err => { console.error(err); process.exit(1); });
