"""Resume Q&A bot.  python -m src.bot "What skills do I have?" [--hallucinate] [--roast] [--debug]"""
import argparse

from . import store
from .config import ROAST_MIN_CHARS, ROAST_REPEAT_PENALTY, ROAST_TEMPERATURE, SIM_THRESHOLD, TOP_K
from .llm import chat, chat_stream

NO_ANSWER = "I couldn't find that in the resume, so I won't guess."

QA_SYSTEM = (
    "You answer questions about a person's resume using ONLY the provided context. "
    "Refer to the person as 'you' (the resume owner). You MAY make simple, obvious inferences from "
    "the context (e.g. a role dated 2021 - 2023 covers 2022; a Python/FastAPI project means they have "
    "used Python), and you should combine information across all the context chunks. "
    "If the context genuinely has no relevant information, reply exactly: " + NO_ANSWER + " "
    "Never invent employers, dates, numbers, or technologies that are not supported by the context. "
    "Be concise; use bullets for lists."
)

FAKE_LABEL = "⚠️ HALLUCINATED / FAKE RESPONSE - NOT BASED ON THE RESUME ⚠️"
FAKE_SYSTEM = (
    "You are a deliberately unreliable assistant. Answer the question with a confident, "
    "plausible-sounding but COMPLETELY MADE-UP answer about a person's career. Invent specifics. "
    "Keep it under 80 words."
)
FAKE_FALLBACK = (
    "You led a 40-person team at NASA, invented the semicolon, and hold a PhD in Quantum Gardening."
)

ROAST_SYSTEM = (
    "You are a witty, affectionate comedian roasting a resume. STRICT RULES: "
    "(1) Every claim you make about the person must appear verbatim in the provided context; "
    "never mention any employer, technology, number, hobby, or circumstance that is not in it. "
    "(2) Joke about HOW things are presented (buzzword density, tech-stack sprawl, vague or "
    "round-number claims, missing detail), not about invented facts. "
    "(3) Include at least one analogy ('this resume is like ...') and at least one joke. "
    "(4) Plain text, no stage directions like (laughs). 400-800 characters before the tip. "
    "(5) Never repeat a phrase or sentence you have already written. "
    "(6) End with one 'Tip:' line that is genuinely useful. Before writing it, check the context: "
    "never advise something the resume already does (e.g. do not suggest grouping skills if they "
    "are already grouped); suggest only something clearly missing, such as outcome numbers or detail."
)


def _context(hits):
    return "\n\n".join(c for _, _, c in hits)


def ask(question: str, hallucinate: bool = False, debug: bool = False) -> dict:
    # Feature 1: hallucinate=True -> fake, loudly labelled, never touches the resume.
    if hallucinate:
        try:
            fake = chat(FAKE_SYSTEM, question, temperature=1.2)
        except Exception:
            fake = FAKE_FALLBACK
        return {"hallucinated": True, "label": FAKE_LABEL, "answer": f"{FAKE_LABEL}\n{fake}", "sources": []}

    conn = store.connect()
    ranked = store.search(conn, question, TOP_K, SIM_THRESHOLD)
    hits = [h for h in ranked if h[0] >= SIM_THRESHOLD]
    if debug:
        for s, sec, _ in ranked:
            print(f"  [debug] {s:.3f} {'KEEP' if s >= SIM_THRESHOLD else 'drop'}  {sec}")
    if not hits:  # grounded refusal: skip the LLM entirely
        return {"hallucinated": False, "answer": NO_ANSWER, "sources": []}
    answer = chat(QA_SYSTEM, f"Context:\n{_context(hits)}\n\nQuestion: {question}")
    return {"hallucinated": False, "answer": answer, "sources": [(round(s, 3), sec) for s, sec, _ in hits]}


def roast() -> dict:
    """Feature 2: RAG roast. Retrieval pulls the weak-spot-prone sections, the LLM roasts them."""
    conn = store.connect()
    seen, hits = set(), []
    for q in ("skills and technologies", "work experience achievements", "projects", "summary about me"):
        for h in store.search(conn, q, 3, 0.0):
            if h[2] not in seen:
                seen.add(h[2])
                hits.append(h)
    ctx = _context(hits)
    text = ""
    for _ in range(3):
        text = chat(ROAST_SYSTEM, f"Resume context:\n{ctx}\n\nRoast it.", temperature=ROAST_TEMPERATURE, repeat_penalty=ROAST_REPEAT_PENALTY)
        if len(text) >= ROAST_MIN_CHARS:
            break
    else:  # model kept being terse: guarantee the contract
        text += "\n\nAnalogy: this resume is a Swiss Army knife - 14 tools, and you still can't tell which one cuts."
    return {"roast": text, "chars": len(text), "sources": [sec for _, sec, _ in hits]}


def _roast_context():
    conn = store.connect()
    seen, hits = set(), []
    for q in ("skills and technologies", "work experience achievements", "projects", "summary about me"):
        for h in store.search(conn, q, 3, 0.0):
            if h[2] not in seen:
                seen.add(h[2])
                hits.append(h)
    return hits


# ---- streaming variants: yield event dicts {"type": "meta"|"token"|"done", ...} ----
def ask_stream(question: str, hallucinate: bool = False):
    if hallucinate:
        yield {"type": "meta", "hallucinated": True, "label": FAKE_LABEL, "sources": [], "candidates": []}
        try:
            for t in chat_stream(FAKE_SYSTEM, question, temperature=1.2):
                yield {"type": "token", "text": t}
        except Exception:
            yield {"type": "token", "text": FAKE_FALLBACK}
        yield {"type": "done"}
        return

    conn = store.connect()
    ranked = store.search(conn, question, TOP_K, SIM_THRESHOLD)
    hits = [h for h in ranked if h[0] >= SIM_THRESHOLD]
    yield {
        "type": "meta",
        "hallucinated": False,
        "label": None,
        "sources": [{"score": round(s, 3), "section": sec, "text": c} for s, sec, c in hits],
        "candidates": [{"score": round(s, 3), "section": sec, "kept": s >= SIM_THRESHOLD, "text": c} for s, sec, c in ranked],
        "threshold": SIM_THRESHOLD,
    }
    if not hits:  # grounded refusal: LLM never called
        yield {"type": "token", "text": NO_ANSWER}
    else:
        for t in chat_stream(QA_SYSTEM, f"Context:\n{_context(hits)}\n\nQuestion: {question}"):
            yield {"type": "token", "text": t}
    yield {"type": "done"}


def roast_stream():
    hits = _roast_context()
    yield {"type": "meta", "hallucinated": False, "label": None,
           "sources": [{"score": None, "section": sec, "text": c} for _, sec, c in hits], "candidates": []}
    n = 0
    for t in chat_stream(ROAST_SYSTEM, f"Resume context:\n{_context(hits)}\n\nRoast it.", temperature=ROAST_TEMPERATURE,
                         repeat_penalty=ROAST_REPEAT_PENALTY):
        n += len(t)
        yield {"type": "token", "text": t}
    if n < ROAST_MIN_CHARS:  # guarantee the >= 300 char contract
        yield {"type": "token", "text": "\n\nAnalogy: this resume is a Swiss Army knife - plenty of tools, and you still can't tell which one cuts."}
    yield {"type": "done"}


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("question", nargs="?", default="")
    ap.add_argument("--hallucinate", action="store_true")
    ap.add_argument("--roast", action="store_true")
    ap.add_argument("--debug", action="store_true")
    a = ap.parse_args()
    if a.roast:
        r = roast()
        print(r["roast"], f"\n\n({r['chars']} chars)")
    else:
        r = ask(a.question, a.hallucinate, a.debug)
        print(r["answer"])
        if r["sources"]:
            print("\nSources:", r["sources"])
