"""Section-aware chunking.

Strategy: split on markdown headings (## section, ### entry such as one job or one project),
so a chunk is one coherent unit ("Software Engineer at Acme"), never half of one job glued
to half of another. Every chunk is prefixed with its heading path ("Experience > Software
Engineer ...") so it is self-describing once retrieved out of context.

Only when a unit exceeds MAX_CHUNK_CHARS is it split further, on bullet/sentence boundaries,
with OVERLAP_ITEMS items repeated so a fact that straddles the split is not lost.
"""
import re
from dataclasses import dataclass

from .config import MAX_CHUNK_CHARS, OVERLAP_ITEMS


@dataclass
class Chunk:
    section: str
    content: str


def _items(body: str) -> list[str]:
    """Break a body into bullets, or sentences for prose."""
    lines = [l.strip() for l in body.splitlines() if l.strip()]
    if any(l.startswith(("- ", "* ")) for l in lines):
        return lines
    return [s for s in re.split(r"(?<=[.!?])\s+", " ".join(lines)) if s]


def _pack(prefix: str, items: list[str]) -> list[str]:
    out, cur, i = [], [], 0
    while i < len(items):
        cur.append(items[i])
        i += 1
        full = len(prefix) + sum(len(x) + 1 for x in cur) >= MAX_CHUNK_CHARS
        if full and i < len(items):
            out.append(prefix + "\n".join(cur))
            cur = cur[-OVERLAP_ITEMS:] if OVERLAP_ITEMS else []
    if cur:
        out.append(prefix + "\n".join(cur))
    return out


def chunk_markdown(text: str) -> list[Chunk]:
    h2 = h3 = ""
    blocks: list[tuple[str, list[str]]] = []
    for line in text.splitlines():
        if line.startswith("# ") or line.startswith(">"):
            continue  # title / note lines carry no facts
        if line.startswith("## "):
            h2, h3 = line[3:].strip(), ""
            blocks.append((h2, []))
        elif line.startswith("### "):
            h3 = line[4:].strip()
            blocks.append((f"{h2} > {h3}", []))
        elif blocks:
            blocks[-1][1].append(line)

    chunks = []
    for path, lines in blocks:
        body = "\n".join(lines).strip()
        if not body:
            continue
        prefix = f"[{path}]\n"
        if len(prefix) + len(body) <= MAX_CHUNK_CHARS:
            chunks.append(Chunk(path, prefix + body))
        else:
            chunks += [Chunk(path, c) for c in _pack(prefix, _items(body))]
    return chunks


_BULLETS = "•●▪◦‣⁃∙·■*"
_DATE_RANGE = re.compile(r"\b((19|20)\d{2})\s*(-|\u2013|\u2014|to)\s*((19|20)\d{2}|present|current)\b", re.I)


def pdf_to_markdown(raw: str) -> str:
    """Heuristically rebuild the heading structure PDFs lose.
    - ALL-CAPS short line            -> '## Section'
    - non-bullet line with a date range (job / degree entry) -> '### Entry'
    - in a Projects section, a short non-bullet line without a trailing period -> '### Entry'
    - any bullet glyph               -> '- '
    """
    out, section = [], ""
    for line in raw.splitlines():
        s = line.strip()
        if not s:
            continue
        if s[0] in _BULLETS:
            out.append("- " + s.lstrip(_BULLETS + " "))
        elif s.isupper() and len(s) < 40:
            section = s.title()
            out.append(f"## {section}")
        elif len(s) < 100 and _DATE_RANGE.search(s) and "educ" not in section.lower():
            out.append(f"### {s}")
        elif "project" in section.lower() and len(s) < 80 and not s.endswith("."):
            out.append(f"### {s}")
        else:
            out.append(s)
    return "\n".join(out)


def load_text(path: str) -> str:
    if path.lower().endswith(".pdf"):
        from pypdf import PdfReader

        return pdf_to_markdown("\n".join(p.extract_text() or "" for p in PdfReader(path).pages))
    return open(path, encoding="utf-8").read()
