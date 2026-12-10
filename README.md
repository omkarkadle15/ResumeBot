# ResumeBot

A question-answering bot for your resume. Ask about your skills, projects and experience and get
answers retrieved from the resume itself, with the sources shown. Runs fully locally on open-source
models.

## Features

- **Grounded Q&A** - answers are generated only from retrieved resume chunks, with similarity scores and source sections shown for each answer.
- **Refuses instead of guessing** - when nothing in the resume matches closely enough, the bot says so without calling the LLM.
- **Hallucinate mode** - `hallucinate=True` returns a deliberately fabricated answer, clearly labelled as fake.
- **Resume roast** - a RAG-generated, tongue-in-cheek roast of the resume, including analogies and jokes.
- **Streaming chat UI** - React app with a stop button, markdown answers, light/dark themes and a retrieval inspector.
- **Bring your own resume** - upload a Markdown, text or PDF resume from the UI or the API.

## Architecture

```
                 +-------------------+
 resume (.md/.pdf) --> chunker --> nomic-embed-text --> PostgreSQL + pgvector
                 +-------------------+                        |
                                                              | top-K cosine search
 question --> embed --> similarity threshold --> Llama 3.1 --> streamed answer + sources
                              |
                              +-- nothing above threshold --> "not in the resume" (LLM not called)
```

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| API | FastAPI, Uvicorn |
| Embeddings | `nomic-embed-text` (768-d) via Ollama |
| Vector store | PostgreSQL 16 + pgvector (HNSW index, cosine distance) |
| LLM | `llama3.1:8b` via Ollama |

## Prerequisites

- Docker (runs PostgreSQL and Ollama)
- Python 3.10+
- Node.js 20+ (frontend only)

## Getting started

**1. Start the services and pull the models**

```bash
docker compose up -d
docker compose exec ollama ollama pull nomic-embed-text
docker compose exec ollama ollama pull llama3.1:8b
```

**2. Install the backend**

```bash
python -m venv .venv
.venv/Scripts/activate        # Windows; on Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
```

**3. Load a resume**

Put your resume at `resume/resume.md` (a sample is included) and ingest it:

```bash
python -m src.ingest                          # resume/resume.md
python -m src.ingest --file path/to/resume.pdf
```

You can also upload a resume later from the UI.

**4. Run the app**

```bash
# Terminal 1 - API on http://localhost:8000
python -m uvicorn src.api:app --port 8000

# Terminal 2 - UI on http://localhost:5173 (proxies API calls to :8000)
cd frontend
npm install
npm run dev
```

For a single-server setup, build the frontend once with `npm run build` inside `frontend/`;
FastAPI then serves the UI at http://localhost:8000. Without a build, it serves a minimal fallback page
(`ui/index.html`).

## Usage

### Web UI

- Ask a question, or click one of the suggested prompts.
- Toggle **hallucinate** to get a fake, red-flagged answer that ignores the resume.
- Click **Roast** for the resume roast.
- Expand **sources** under an answer to see every candidate chunk, its similarity score, and whether it passed the threshold.
- The sidebar shows the stored chunks and lets you upload a new resume.

### Command line

```bash
python -m src.bot "What skills do I have?"
python -m src.bot "Tell me about a project I worked on."
python -m src.bot "Which technologies have I used?"
python -m src.bot "What skills do I have?" --hallucinate
python -m src.bot --roast
python -m src.bot "What skills do I have?" --debug     # print candidate scores
python -m src.demo                                     # run all of the above
```

## API

Interactive docs are available at http://localhost:8000/docs.

| Endpoint | Description |
|---|---|
| `GET /health` | Status, top-k and similarity threshold |
| `POST /ingest` | Chunk, embed and store a resume file on the server. Body: `{"file": "resume/resume.md"}` |
| `POST /upload` | Upload a `.md`, `.txt` or `.pdf` resume (max 5 MB, multipart field `file`); replaces the stored resume |
| `GET /chunks` | The stored resume chunks |
| `POST /ask` | Body: `{"question": "...", "hallucinate": false}`. Returns `answer`, `hallucinated`, `label`, `sources` |
| `POST /ask/stream` | Same as `/ask`, streamed as NDJSON events: `meta`, `token`, `done`, `error` |
| `GET /roast` | The resume roast |
| `GET /roast/stream` | The roast, streamed |

Example:

```bash
curl -X POST localhost:8000/ask \
  -H "content-type: application/json" \
  -d '{"question": "Which technologies have I used?"}'
```

## How it works

**Ingestion.** The resume is split by section and entry: each `##` section and each `###` entry (a job,
a project) becomes one chunk, prefixed with its heading path such as
`[Experience > Software Engineer - Acme]`. Entries longer than 700 characters are split on bullet or
sentence boundaries, repeating one item between neighbouring chunks. Chunks are embedded and stored in
PostgreSQL with a pgvector HNSW index.

PDFs are converted to the same structure heuristically: ALL-CAPS lines become sections, lines with a
date range become job entries, and bullet glyphs are normalized. Markdown resumes give the most
precise chunks. Scanned (image-only) PDFs are not supported.

**Retrieval.** The question is embedded and the top-K most similar chunks are fetched by cosine
similarity. Chunks scoring below the threshold are discarded. If none remain, the bot replies that the
information isn't in the resume.

**Answering.** The surviving chunks are passed to Llama 3.1 at low temperature with instructions to
answer only from the context, allowing simple inferences but never inventing employers, dates, numbers
or technologies. The answer streams back together with its sources.

**Hallucinate mode.** Skips retrieval and asks the model for a confident, made-up answer. The response is
prefixed with `HALLUCINATED / FAKE RESPONSE - NOT BASED ON THE RESUME` and flagged with
`hallucinated: true`. If the LLM is unreachable, a canned fake answer is returned with the same label.

**Roast.** Retrieves chunks across skills, experience, projects and summary, then asks the model for a
roast with at least one analogy and one joke, ending with a tip. Output is guaranteed to be at least
300 characters.

## Configuration

All settings are environment variables with defaults in `src/config.py`.

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `postgresql://resume:resume@localhost:5433/resumebot` | PostgreSQL connection string |
| `OLLAMA_URL` | `http://localhost:11434` | Ollama server |
| `EMBED_MODEL` | `nomic-embed-text` | Embedding model (768 dimensions) |
| `LLM_MODEL` | `llama3.1:8b` | Chat model; `llama3.2:3b` is a faster, lighter option |
| `TOP_K` | `6` | Chunks retrieved per question |
| `SIM_THRESHOLD` | `0.45` | Minimum cosine similarity for a chunk to be used |
| `ROAST_TEMPERATURE` | `0.7` | Sampling temperature for the roast |
| `ROAST_REPEAT_PENALTY` | `1.15` | Repetition penalty for the roast |

Use `--debug` on the CLI, or the sources panel in the UI, to see candidate scores when tuning
`SIM_THRESHOLD`.

## Project structure

```
ResumeBot/
├── docker-compose.yml      PostgreSQL (pgvector) and Ollama
├── requirements.txt
├── resume/resume.md        Sample resume
├── src/
│   ├── api.py              FastAPI app and endpoints
│   ├── bot.py              Q&A, hallucinate mode, roast (+ CLI)
│   ├── chunker.py          Markdown / PDF chunking
│   ├── store.py            pgvector schema, insert and search
│   ├── llm.py              Ollama embedding and chat clients
│   ├── ingest.py           Ingestion CLI
│   ├── demo.py             Demo queries
│   └── config.py           Settings
├── frontend/               React + Vite + Tailwind app
└── ui/index.html           Minimal fallback page
```
