"""python -m src.ingest [--file resume/resume.md]"""
import argparse

from . import store
from .chunker import chunk_markdown, load_text

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--file", default="resume/resume.md")
    a = ap.parse_args()
    chunks = chunk_markdown(load_text(a.file))
    conn = store.connect()
    store.init_schema(conn)
    store.replace_chunks(conn, chunks)
    print(f"Ingested {len(chunks)} chunks from {a.file}")
    for c in chunks:
        print(f"  - {c.section} ({len(c.content)} chars)")
