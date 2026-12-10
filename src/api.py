"""FastAPI service.  uvicorn src.api:app --reload   (docs at http://localhost:8000/docs)"""
import json
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import bot, store
from .chunker import chunk_markdown, load_text
from .config import SIM_THRESHOLD, TOP_K

app = FastAPI(title="Resume Q&A Bot", description="RAG over a resume: pgvector + Ollama (Llama 3.1)")


class AskRequest(BaseModel):
    question: str = Field(min_length=1, examples=["What skills do I have?"])
    hallucinate: bool = Field(False, description="True returns a FAKE answer, clearly labelled")
    debug: bool = False


class AskResponse(BaseModel):
    answer: str
    hallucinated: bool
    label: str | None = None
    sources: list = []


class IngestRequest(BaseModel):
    file: str = "resume/resume.md"


# Plain `def` endpoints: FastAPI runs them in a threadpool, so blocking DB/LLM calls don't stall the loop.
@app.get("/health")
def health():
    return {"status": "ok", "top_k": TOP_K, "similarity_threshold": SIM_THRESHOLD}


@app.post("/ingest")
def ingest(req: IngestRequest):
    try:
        chunks = chunk_markdown(load_text(req.file))
    except FileNotFoundError:
        raise HTTPException(404, f"File not found: {req.file}")
    conn = store.connect()
    store.init_schema(conn)
    store.replace_chunks(conn, chunks)
    return {"chunks": len(chunks), "sections": [c.section for c in chunks]}


@app.post("/ask", response_model=AskResponse)
def ask(req: AskRequest):
    return bot.ask(req.question, req.hallucinate, req.debug)


@app.get("/roast")
def roast():
    return bot.roast()


# ---------- streaming + UI ----------
def _ndjson(events):
    try:
        for e in events:
            yield json.dumps(e) + "\n"
    except Exception as exc:  # surface failures to the UI instead of a silently cut stream
        yield json.dumps({"type": "error", "message": str(exc)}) + "\n"


@app.post("/ask/stream")
def ask_stream(req: AskRequest):
    return StreamingResponse(_ndjson(bot.ask_stream(req.question, req.hallucinate)), media_type="application/x-ndjson")


@app.get("/roast/stream")
def roast_stream():
    return StreamingResponse(_ndjson(bot.roast_stream()), media_type="application/x-ndjson")


UPLOAD_DIR = Path("uploads")
MAX_UPLOAD = 5 * 1024 * 1024


@app.post("/upload")
def upload(file: UploadFile = File(...)):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in (".md", ".txt", ".pdf"):
        raise HTTPException(400, "Upload a .md, .txt or .pdf resume")
    data = file.file.read(MAX_UPLOAD + 1)
    if len(data) > MAX_UPLOAD:
        raise HTTPException(413, "File too large (max 5 MB)")
    UPLOAD_DIR.mkdir(exist_ok=True)
    path = UPLOAD_DIR / f"resume{ext}"  # fixed name: never trust the client-supplied filename
    path.write_bytes(data)
    chunks = chunk_markdown(load_text(str(path)))
    if not chunks:
        raise HTTPException(422, "No text could be extracted (scanned PDF?)")
    conn = store.connect()
    store.init_schema(conn)
    store.replace_chunks(conn, chunks)
    return {"filename": file.filename, "chunks": len(chunks), "sections": [c.section for c in chunks]}


@app.get("/chunks")
def chunks():
    """The stored resume as chunks, for the UI's resume panel."""
    conn = store.connect()
    return [{"section": sec, "content": content} for sec, content in store.all_chunks(conn)]


ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "frontend" / "dist"
if (DIST / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")


@app.get("/", include_in_schema=False)
def index():
    # React build if present (npm run build in frontend/), otherwise the basic static page.
    built = DIST / "index.html"
    return FileResponse(built if built.exists() else ROOT / "ui" / "index.html")
