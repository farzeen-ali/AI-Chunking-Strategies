// ===================================================================
// AI Knowledge Ingestion Pipeline — Dashboard
// Vanilla JS. No frameworks, no build step.
// ===================================================================

const STAGE_DEFS = [
  { key: 'upload', label: 'Uploading PDF' },
  { key: 'parsing', label: 'Parsing PDF' },
  { key: 'markdown', label: 'Converting to Markdown' },
  { key: 'metadata', label: 'Extracting Metadata' },
  { key: 'cleaning', label: 'Cleaning Document' },
  { key: 'recursiveChunking', label: 'Generating Recursive Chunks' },
  { key: 'semanticChunking', label: 'Generating Semantic Chunks' },
  { key: 'parentChild', label: 'Building Parent-Child Tree' },
  { key: 'geminiSummary', label: 'Generating Gemini Summary' },
  { key: 'completed', label: 'Completed' },
];

const SPLIT_METHOD_COLORS = {
  heading: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  paragraph: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  sentence: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  'hard-split': 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

let selectedFile = null;

const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const fileNameLabel = document.getElementById('fileNameLabel');
const processBtn = document.getElementById('processBtn');
const processBtnLabel = document.getElementById('processBtnLabel');
const uploadError = document.getElementById('uploadError');
const timelineSection = document.getElementById('timelineSection');
const timelineEl = document.getElementById('timeline');
const resultsEl = document.getElementById('results');

// ---------- File selection ----------

dropZone.addEventListener('click', () => fileInput.click());

dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('border-indigo-500/60', 'bg-indigo-500/5');
});
dropZone.addEventListener('dragleave', () => {
  dropZone.classList.remove('border-indigo-500/60', 'bg-indigo-500/5');
});
dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('border-indigo-500/60', 'bg-indigo-500/5');
  if (e.dataTransfer.files?.[0]) handleFileSelect(e.dataTransfer.files[0]);
});

fileInput.addEventListener('change', () => {
  if (fileInput.files?.[0]) handleFileSelect(fileInput.files[0]);
});

function handleFileSelect(file) {
  uploadError.classList.add('hidden');

  if (file.type !== 'application/pdf') {
    showUploadError('Only PDF files are supported.');
    return;
  }
  const MAX_MB = 20;
  if (file.size > MAX_MB * 1024 * 1024) {
    showUploadError(`File is too large. Max size is ${MAX_MB}MB.`);
    return;
  }

  selectedFile = file;
  fileNameLabel.textContent = `${file.name} · ${(file.size / 1024).toFixed(1)} KB`;
  processBtn.disabled = false;
}

function showUploadError(message) {
  uploadError.textContent = message;
  uploadError.classList.remove('hidden');
  selectedFile = null;
  processBtn.disabled = true;
}

// ---------- Upload + processing ----------

processBtn.addEventListener('click', async () => {
  if (!selectedFile) return;

  setProcessing(true);
  resultsEl.classList.add('hidden');
  timelineSection.classList.remove('hidden');
  renderTimelineSkeleton();

  const formData = new FormData();
  formData.append('file', selectedFile);

  try {
    const response = await fetch('/ai/upload', { method: 'POST', body: formData });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Upload failed.');
    }

    await animateTimeline(data.processingLog);
    renderResults(data);
    resultsEl.classList.remove('hidden');
    resultsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    showUploadError(err.message || 'Something went wrong while processing the document.');
    timelineSection.classList.add('hidden');
  } finally {
    setProcessing(false);
  }
});

function setProcessing(isProcessing) {
  processBtn.disabled = isProcessing || !selectedFile;
  processBtnLabel.textContent = isProcessing ? 'Processing…' : 'Process Document';
}

function renderTimelineSkeleton() {
  timelineEl.innerHTML = STAGE_DEFS.map(
    (stage) => `
    <div id="stage-${stage.key}" class="stage-row flex items-center gap-3 py-2 opacity-40">
      <span class="stage-dot w-2.5 h-2.5 rounded-full bg-base-600 flex-shrink-0"></span>
      <span class="text-sm text-slate-400 flex-1">${stage.label}…</span>
      <span class="stage-meta text-xs text-slate-600 font-mono"></span>
    </div>`,
  ).join('');

  // Mark the very first stage active immediately while the request is in flight.
  const first = document.getElementById('stage-upload');
  first.classList.remove('opacity-40');
  first.querySelector('.stage-dot').outerHTML =
    '<span class="spinner w-2.5 h-2.5 flex-shrink-0"></span>';
}

async function animateTimeline(processingLog) {
  for (const step of processingLog) {
    const row = document.getElementById(`stage-${step.key}`);
    if (!row) continue;

    row.classList.remove('opacity-40');
    const dot = row.querySelector('.stage-dot, .spinner');
    const isLast = step.key === 'completed';
    dot.outerHTML = `<span class="stage-dot w-2.5 h-2.5 rounded-full ${
      isLast ? 'bg-emerald-400' : 'bg-indigo-400'
    } flex-shrink-0"></span>`;

    row.querySelector('span.text-sm').textContent = step.message;
    row.querySelector('span.text-sm').classList.remove('text-slate-400');
    row.querySelector('span.text-sm').classList.add('text-slate-200');
    row.querySelector('.stage-meta').textContent =
      step.durationMs > 0 ? `${step.durationMs}ms` : '';

    // Reveal the next pending stage as "in progress" while we pause.
    const nextIndex = STAGE_DEFS.findIndex((s) => s.key === step.key) + 1;
    if (nextIndex < STAGE_DEFS.length) {
      const nextRow = document.getElementById(`stage-${STAGE_DEFS[nextIndex].key}`);
      if (nextRow) {
        nextRow.classList.remove('opacity-40');
        const nextDot = nextRow.querySelector('.stage-dot');
        if (nextDot) nextDot.outerHTML = '<span class="spinner w-2.5 h-2.5 flex-shrink-0"></span>';
      }
    }

    await sleep(Math.min(Math.max(step.durationMs, 180), 550));
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---------- Rendering results ----------

function renderResults(data) {
  renderMetadata(data.metadata);
  renderSummary(data.summary);
  renderStats(data.stats);
  renderMarkdown(data.cleanedMarkdown);
  renderRecursiveChunks(data.recursiveChunks);
  renderSemanticChunks(data.semanticChunks);
  renderParentChildTree(data.parentChildTree);
}

function renderMetadata(meta) {
  const rows = [
    ['Title', meta.title],
    ['File Name', meta.fileName],
    ['File Size', `${meta.fileSizeKB} KB`],
    ['Pages', meta.pageCount],
    ['Word Count', meta.wordCount.toLocaleString()],
    ['Character Count', meta.charCount.toLocaleString()],
    ['Reading Time', `${meta.estimatedReadingTimeMinutes} min`],
    ['Headings Detected', meta.headingCount],
    ['Language', meta.language],
    ['Processed At', new Date(meta.createdAt).toLocaleString()],
  ];

  document.getElementById('metadataGrid').innerHTML = rows
    .map(
      ([label, value]) => `
      <div>
        <dt class="text-[11px] uppercase tracking-wide text-slate-500 mb-0.5">${escapeHtml(label)}</dt>
        <dd class="text-slate-200 font-medium truncate" title="${escapeHtml(String(value))}">${escapeHtml(String(value))}</dd>
      </div>`,
    )
    .join('');
}

function renderSummary(summary) {
  document.getElementById('summaryContent').innerHTML = renderMarkdownToHtml(summary);
}

function renderStats(stats) {
  const tiles = [
    ['Recursive Chunks', stats.recursiveChunkCount, 'text-indigo-300'],
    ['Semantic Chunks', stats.semanticChunkCount, 'text-emerald-300'],
    ['Parents', stats.parentCount, 'text-violet-300'],
    ['Children', stats.childCount, 'text-sky-300'],
    ['Avg Recursive Chars', stats.avgRecursiveChunkChars, 'text-amber-300'],
    ['Avg Semantic Chars', stats.avgSemanticChunkChars, 'text-fuchsia-300'],
    ['Avg Children / Parent', stats.avgChildrenPerParent, 'text-rose-300'],
  ];

  document.getElementById('statsGrid').innerHTML = tiles
    .map(
      ([label, value, color]) => `
      <div class="border border-base-700 rounded-xl p-4 bg-base-850/50">
        <div class="text-2xl font-bold ${color}">${value}</div>
        <div class="text-[11px] text-slate-500 mt-1">${escapeHtml(label)}</div>
      </div>`,
    )
    .join('');
}

function renderMarkdown(markdown) {
  document.getElementById('markdownViewer').innerHTML = renderMarkdownToHtml(markdown);
}

function renderRecursiveChunks(chunks) {
  document.getElementById('recursiveList').innerHTML = chunks
    .map((chunk, i) => {
      const badge = SPLIT_METHOD_COLORS[chunk.splitMethod] || SPLIT_METHOD_COLORS.paragraph;
      return `
      <div class="border border-base-700 rounded-xl p-4 bg-base-850/50">
        <div class="flex items-center justify-between mb-2">
          <span class="text-xs font-semibold text-slate-400">#${i + 1} · ${escapeHtml(truncate(chunk.sectionTitle, 40))}</span>
          <span class="text-[10px] font-medium px-2 py-0.5 rounded-full border ${badge}">${chunk.splitMethod}</span>
        </div>
        <p class="text-xs text-slate-400 leading-relaxed font-mono mb-2 chunk-content" data-full="${escapeHtml(chunk.content)}">${escapeHtml(truncate(chunk.content, 220))}</p>
        <div class="flex items-center justify-between text-[11px] text-slate-600">
          <span>${chunk.wordCount} words · ${chunk.charCount} chars</span>
          ${chunk.content.length > 220 ? `<button class="expand-btn text-indigo-400 hover:text-indigo-300">Show more</button>` : ''}
        </div>
      </div>`;
    })
    .join('');

  attachExpandHandlers('#recursiveList');
}

function renderSemanticChunks(chunks) {
  document.getElementById('semanticList').innerHTML = chunks
    .map(
      (chunk, i) => `
      <div class="border border-base-700 rounded-xl p-4 bg-base-850/50">
        <div class="flex items-center justify-between mb-2">
          <span class="text-xs font-semibold text-slate-400">#${i + 1} · ${escapeHtml(truncate(chunk.sectionTitle, 40))}</span>
          <span class="text-[10px] font-medium px-2 py-0.5 rounded-full border bg-teal-500/15 text-teal-300 border-teal-500/30">${chunk.paragraphCount} paragraph${chunk.paragraphCount === 1 ? '' : 's'}</span>
        </div>
        <p class="text-xs text-slate-400 leading-relaxed font-mono mb-2 chunk-content" data-full="${escapeHtml(chunk.content)}">${escapeHtml(truncate(chunk.content, 220))}</p>
        <div class="flex items-center justify-between text-[11px] text-slate-600">
          <span>${chunk.wordCount} words · ${chunk.charCount} chars</span>
          ${chunk.content.length > 220 ? `<button class="expand-btn text-indigo-400 hover:text-indigo-300">Show more</button>` : ''}
        </div>
      </div>`,
    )
    .join('');

  attachExpandHandlers('#semanticList');
}

function renderParentChildTree(tree) {
  document.getElementById('treeList').innerHTML = tree
    .map((parent, pi) => {
      const children = parent.childChunks
        .map(
          (child, ci) => `
        <div class="flex gap-2 items-start">
          <div class="flex flex-col items-center pt-1 flex-shrink-0">
            <span class="text-slate-600 text-xs">↓</span>
          </div>
          <div class="flex-1 border border-base-700 rounded-lg p-3 bg-base-900/60">
            <div class="flex items-center justify-between mb-1">
              <span class="text-[11px] font-semibold text-sky-300">Child ${ci + 1}</span>
              <span class="text-[10px] text-slate-600">${child.wordCount} words</span>
            </div>
            <p class="text-xs text-slate-400 font-mono chunk-content" data-full="${escapeHtml(child.content)}">${escapeHtml(truncate(child.content, 160))}</p>
            ${child.content.length > 160 ? `<button class="expand-btn text-indigo-400 hover:text-indigo-300 text-[11px] mt-1">Show more</button>` : ''}
          </div>
        </div>`,
        )
        .join('');

      return `
      <div class="border border-base-700 rounded-xl p-4 bg-base-850/50">
        <div class="flex items-center justify-between mb-2">
          <span class="text-sm font-bold text-violet-300">Parent ${pi + 1} · ${escapeHtml(truncate(parent.title, 60))}</span>
          <span class="text-[10px] font-medium px-2 py-0.5 rounded-full border bg-violet-500/15 text-violet-300 border-violet-500/30">${parent.childChunks.length} children</span>
        </div>
        <details class="mb-3">
          <summary class="text-xs text-slate-500 cursor-pointer hover:text-slate-300">View parent markdown</summary>
          <p class="text-xs text-slate-400 font-mono mt-2 whitespace-pre-wrap">${escapeHtml(truncate(parent.markdown, 600))}</p>
        </details>
        <div class="space-y-2 pl-2 border-l-2 border-base-700 ml-1">${children || '<p class="text-xs text-slate-600">No child chunks in this section.</p>'}</div>
      </div>`;
    })
    .join('');

  attachExpandHandlers('#treeList');
}

function attachExpandHandlers(containerSelector) {
  document.querySelectorAll(`${containerSelector} .expand-btn`).forEach((btn) => {
    btn.addEventListener('click', () => {
      const contentEl = btn.parentElement.parentElement.querySelector('.chunk-content');
      const expanded = contentEl.dataset.expanded === 'true';
      contentEl.textContent = expanded ? truncate(contentEl.dataset.full, 220) : contentEl.dataset.full;
      contentEl.dataset.expanded = expanded ? 'false' : 'true';
      btn.textContent = expanded ? 'Show more' : 'Show less';
    });
  });
}

// ---------- Tabs ----------

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.add('hidden'));
    document.getElementById(`panel-${btn.dataset.tab}`).classList.remove('hidden');
  });
});

// ---------- Helpers ----------

function truncate(text, max) {
  if (!text) return '';
  return text.length > max ? `${text.slice(0, max).trim()}…` : text;
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str ?? '';
  return div.innerHTML;
}

/** Minimal, dependency-free Markdown -> HTML renderer for the viewer/summary panes. */
function renderMarkdownToHtml(markdown) {
  if (!markdown) return '<p class="text-slate-600">Nothing to display.</p>';

  const blocks = markdown.split(/\n{2,}/);

  return blocks
    .map((block) => {
      const escaped = escapeHtml(block);
      const headingMatch = block.match(/^(#{1,4})\s+(.+)$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const text = inlineFormat(escapeHtml(headingMatch[2]));
        return `<h${level}>${text}</h${level}>`;
      }

      const lines = block.split('\n');
      if (lines.every((l) => /^-\s+/.test(l.trim()))) {
        const items = lines.map((l) => `<li>${inlineFormat(escapeHtml(l.trim().replace(/^-\s+/, '')))}</li>`).join('');
        return `<ul>${items}</ul>`;
      }

      return `<p>${inlineFormat(escaped).replace(/\n/g, '<br/>')}</p>`;
    })
    .join('\n');
}

function inlineFormat(escapedText) {
  return escapedText
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
}
