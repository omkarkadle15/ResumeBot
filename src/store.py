import psycopg

from .chunker import Chunk
from .config import DB_DSN, EMBED_DIM
from .llm import embed


def _vec(v: list[float]) -> str:
    return "[" + ",".join(f"{x:.6f}" for x in v) + "]"


def connect():
    return psycopg.connect(DB_DSN, autocommit=True)


def init_schema(conn):
    conn.execute("CREATE EXTENSION IF NOT EXISTS vector")
    conn.execute(
        f"""CREATE TABLE IF NOT EXISTS resume_chunks (
              id SERIAL PRIMARY KEY,
              section TEXT NOT NULL,
              content TEXT NOT NULL,
              embedding vector({EMBED_DIM}) NOT NULL)"""
    )
    conn.execute(
        "CREATE INDEX IF NOT EXISTS resume_chunks_hnsw ON resume_chunks "
        "USING hnsw (embedding vector_cosine_ops)"
    )


def replace_chunks(conn, chunks: list[Chunk]):
    vecs = embed([c.content for c in chunks], "document")
    conn.execute("TRUNCATE resume_chunks RESTART IDENTITY")
    with conn.cursor() as cur:
        cur.executemany(
            "INSERT INTO resume_chunks (section, content, embedding) VALUES (%s,%s,%s::vector)",
            [(c.section, c.content, _vec(v)) for c, v in zip(chunks, vecs)],
        )


def search(conn, query: str, k: int, threshold: float):
    """Top-K cosine search. Returns [(similarity, section, content)] with similarity >= threshold
    (also returns the raw ranked list so --debug can show what was filtered)."""
    qv = _vec(embed([query], "query")[0])
    rows = conn.execute(
        "SELECT 1 - (embedding <=> %s::vector) AS sim, section, content "
        "FROM resume_chunks ORDER BY embedding <=> %s::vector LIMIT %s",
        (qv, qv, k),
    ).fetchall()
    return [(float(s), sec, c) for s, sec, c in rows]


def all_chunks(conn):
    return conn.execute("SELECT section, content FROM resume_chunks ORDER BY id").fetchall()
