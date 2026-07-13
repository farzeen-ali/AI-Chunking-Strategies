# AI Knowledge Ingestion Pipeline

A complete, from-scratch **Automated AI Knowledge Ingestion Pipeline** for the AI Engineering course.

Upload a PDF and watch it flow through every stage of a real RAG ingestion pipeline — parsing, Markdown
conversion, metadata extraction, cleaning, recursive chunking, semantic chunking, parent-child mapping,
and Gemini-powered summarization — all visualized live in the browser.

**Vector databases and embeddings are intentionally out of scope for this stage.** This project is the
foundation those future videos will build on.

---

## 1. Tech Stack

| Layer    | Choice |
|----------|--------|
| Backend  | NestJS + TypeScript |
| Uploads  | Multer (in-memory, no disk writes) |
| PDF parsing | `pdf-parse` |
| Summarization | `@google/genai` — Gemini 2.5 Flash |
| Config | `@nestjs/config` (`.env`) |
| Frontend | Static HTML + Tailwind CSS (CDN) + vanilla JavaScript |

No React, no Next.js, no Redis, no Docker, no database. The backend serves the frontend directly, so
**the browser is the only tool you need to test this project.**

---

## 2. Folder Structure

```
Chunking/
├── src/
│   ├── main.ts                     # Bootstraps Nest, serves /public, starts the HTTP server
│   ├── app.module.ts                # Root module — wires ConfigModule + AiModule
│   └── ai/
│       ├── ai.module.ts             # Declares the controller + all pipeline providers
│       ├── ai.controller.ts         # POST /ai/upload (Multer file interceptor)
│       ├── ai.service.ts            # Orchestrates every pipeline stage, builds the processing log
│       ├── interfaces/
│       │   └── pipeline.interfaces.ts  # Shared TypeScript types for the whole pipeline
│       ├── utils/
│       │   └── text.utils.ts        # Sentence/paragraph splitting, word overlap, reading time, ids
│       └── pipeline/
│           ├── chunking.config.ts          # Tunable chunk-size constants
│           ├── sectionizer.util.ts         # Splits Markdown into heading-based sections
│           ├── pdf-parser.service.ts       # Stage 1: PDF → raw text (pdf-parse)
│           ├── markdown-converter.service.ts # Stage 2: raw text → Markdown (heuristics)
│           ├── metadata-extractor.service.ts # Stage 3: title/word count/reading time/etc.
│           ├── document-cleaner.service.ts   # Stage 4: strip noise, normalize whitespace
│           ├── recursive-chunker.service.ts  # Stage 5: heading → paragraph → sentence splitting
│           ├── semantic-chunker.service.ts   # Stage 6: rule-based paragraph grouping
│           ├── parent-child-mapper.service.ts # Stage 7: builds the Parent/Child tree
│           └── gemini-summarizer.service.ts   # Stage 8: Gemini 2.5 Flash summary
├── public/
│   ├── index.html                   # Dashboard markup (Tailwind CDN, dark theme)
│   └── app.js                       # All dashboard interactivity (upload, timeline, tabs, rendering)
├── samples/
│   └── sample-rag-notes.pdf         # A ready-made PDF for testing the dashboard immediately
├── .env.example                     # Copy to .env and fill in GEMINI_API_KEY
├── package.json
└── tsconfig.json
```

---

## 3. How the Pipeline Works

`POST /ai/upload` runs every stage **synchronously, in one request**, and returns the full result as
JSON — including a `processingLog` array with a message and duration for each stage. The frontend
replays that log with a short animated delay per stage so you can *see* the pipeline work, even though
it's a single HTTP round trip (no WebSockets/SSE needed — keeps the project dependency-free).

### Stage-by-stage

1. **Upload** — `ai.controller.ts` accepts a single `file` field via Multer, validates it's a PDF, and
   caps size at `MAX_UPLOAD_MB` (default 20MB). The file never touches disk — it stays in memory.
2. **Parsing** (`pdf-parser.service.ts`) — `pdf-parse` extracts raw text and page count.
3. **Markdown conversion** (`markdown-converter.service.ts`) — Since PDF text extraction throws away
   all font/layout information, headings are detected using **line-shape heuristics**: numbered patterns
   (`1.`, `1.1`), `Chapter`/`Section` prefixes, ALL-CAPS short lines, and Title Case short lines. Everything
   else is re-flowed into paragraphs, rejoining words that were hyphenated across a line break.
4. **Metadata extraction** (`metadata-extractor.service.ts`) — title (first heading, or filename fallback),
   word/char counts, estimated reading time, heading count, and a lightweight language heuristic.
5. **Cleaning** (`document-cleaner.service.ts`) — strips control characters, normalizes bullets, drops
   standalone page-number lines, and removes headers/footers that repeat 3+ times across the document.
6. **Recursive chunking** (`recursive-chunker.service.ts`) — a reimplementation of the classic
   `RecursiveCharacterTextSplitter` pattern: split by heading section → paragraph → sentence → hard
   character split, only descending a level when the piece above is still too large. Chunks under
   `CHUNKING_CONFIG.recursive.maxChunkChars` (800 by default) carry a small character overlap forward.
7. **Semantic chunking** (`semantic-chunker.service.ts`) — **rule-based, no embeddings.** Consecutive
   paragraphs in the same section are merged into one chunk while they share enough vocabulary
   (Jaccard word overlap on non-stopword tokens ≥ `similarityThreshold`) and stay under
   `maxChunkChars`. A topic shift or a new heading starts a fresh chunk.
8. **Parent-Child mapping** (`parent-child-mapper.service.ts`) — every heading section becomes a
   **Parent** (`{ id, title, markdown, childChunks }`); its recursive chunks become **Children**
   (`{ id, parentId, content, wordCount }`). This is the classic small-child / big-parent retrieval
   pattern used across production RAG systems.
9. **Gemini summary** (`gemini-summarizer.service.ts`) — sends the cleaned Markdown (truncated to
   15,000 characters) to `gemini-2.5-flash` for a TL;DR + bullet-point summary. If `GEMINI_API_KEY` is
   missing or the call fails, the pipeline **does not crash** — it returns a clear fallback message so
   the rest of the demo still works.
10. **Completed** — the controller returns the full `IngestionResult` JSON to the browser.

### Tunables

Chunk sizes and the semantic similarity threshold live in one place:
[chunking.config.ts](src/ai/pipeline/chunking.config.ts) — adjust these when experimenting with
different chunking strategies in future videos.

---

## 4. Setup

### Prerequisites
- Node.js 18+
- A free Gemini API key from [aistudio.google.com/apikey](https://aistudio.google.com/apikey) (optional —
  the app runs fine without one, it just skips the summary)

### Install

```bash
npm install
```

### Configure

```bash
cp .env.example .env
```

Edit `.env`:

```
GEMINI_API_KEY=your_real_key_here
GEMINI_MODEL=gemini-2.5-flash
PORT=3000
MAX_UPLOAD_MB=20
```

### Run

```bash
npm run start:dev
```

Then open **http://localhost:3000** — that's it. The dashboard and the API are served from the same
NestJS app.

---

## 5. Testing in the Browser (no Postman needed)

1. Open `http://localhost:3000`.
2. Drag a PDF onto the drop zone (or click it to browse). A ready-made sample is included at
   [samples/sample-rag-notes.pdf](samples/sample-rag-notes.pdf) if you don't have one handy.
3. Click **Process Document**.
4. Watch the **Processing Timeline** animate through all ten stages with real per-stage durations.
5. Once complete, explore:
   - **Document Metadata** card — title, page count, word count, reading time, etc.
   - **Gemini Summary** card — TL;DR + bullet points (or a fallback message if no API key is set).
   - **Chunk Statistics** — counts and averages across both chunking strategies.
   - **Markdown Viewer / Recursive Chunks / Semantic Chunks / Parent-Child Tree** tabs — click through
     each. The Parent-Child tab visually nests `Parent → Child 1 → Child 2 → …` per section, and every
     chunk card has a "Show more" toggle to expand full content.

---

## 6. Known Limitations (by design, for this stage)

- **Heading detection is heuristic, not perfect.** `pdf-parse` discards font size/weight, so headings
  are inferred from line shape (numbering, capitalization, length). Documents with unconventional
  formatting may misclassify a line here and there — this is a known trade-off of text-only PDF
  extraction and is why production systems often use layout-aware parsers for this stage.
- **Paragraph boundaries depend on blank lines in the extracted text.** Some PDFs (especially ones
  generated from tightly flowed layouts) don't preserve blank lines between paragraphs, so the
  cleaner/chunkers may see two paragraphs as one. Documents with clear blank-line separation between
  paragraphs chunk more granularly.
- **Semantic chunking is rule-based (Jaccard word overlap), not embedding-based.** That's intentional
  for this stage — embeddings/vector search are reserved for a future video.
- **No persistence.** Nothing is written to disk or a database; each upload is processed in memory and
  returned directly. Refreshing the page clears the results.
- **Scanned/image-only PDFs aren't supported** — there's no OCR step (yet).

---

## 7. Security Note

`npm audit` reports one moderate-severity advisory inside `@google/genai`'s transitive dependency
chain (`gaxios` → `uuid`), which comes from Google's official SDK and isn't something this project can
patch directly without forcing a breaking SDK downgrade. Everything else is clean.
