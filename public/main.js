// Minimal front-end wiring for the tutorial
const ingestBtn = document.getElementById('ingestBtn');
const ingestText = document.getElementById('ingestText');
const ingestStatus = document.getElementById('ingestStatus');
const askBtn = document.getElementById('askBtn');
const questionInput = document.getElementById('question');
const answerPre = document.getElementById('answer');
const sourcesDiv = document.getElementById('sources');

async function postJSON(url, data) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (!res.ok) {
    throw new Error(await res.text());
  }
  return await res.json();
}

ingestBtn.addEventListener('click', async () => {
  ingestStatus.textContent = 'Ingesting...';
  try {
    const content = ingestText.value.trim();
    if (!content) return;
    const result = await postJSON('/api/ingest', { texts: [{ content }] });
    ingestStatus.textContent = `Added ${result.chunksAdded} chunks.`;
  } catch (e) {
    ingestStatus.textContent = `Error: ${e}`;
  }
});

askBtn.addEventListener('click', async () => {
  answerPre.textContent = 'Thinking...';
  sourcesDiv.textContent = '';
  try {
    const query = questionInput.value.trim();
    if (!query) return;
    const result = await postJSON('/api/query', { query });
    answerPre.textContent = result.answer;
    sourcesDiv.innerHTML = '<b>Sources:</b><br>' + result.sources.map((s, i) => (
      `#${i+1} (score ${s.score?.toFixed?.(3)}): ${s.content.slice(0, 160)}...`
    )).join('<br>');
  } catch (e) {
    answerPre.textContent = `Error: ${e}`;
  }
});
