import requests

from .config import EMBED_MODEL, LLM_MODEL, OLLAMA_URL


def embed(texts: list[str], kind: str) -> list[list[float]]:
    """kind: 'document' or 'query' (nomic-embed-text expects these task prefixes)."""
    r = requests.post(
        f"{OLLAMA_URL}/api/embed",
        json={"model": EMBED_MODEL, "input": [f"search_{kind}: {t}" for t in texts]},
        timeout=120,
    )
    r.raise_for_status()
    return r.json()["embeddings"]


def _options(temperature: float, repeat_penalty: float | None) -> dict:
    o = {"temperature": temperature}
    if repeat_penalty:
        o["repeat_penalty"] = repeat_penalty  # >1 discourages the model from looping on phrases
    return o


def chat(system: str, user: str, temperature: float = 0.1, repeat_penalty: float | None = None) -> str:
    r = requests.post(
        f"{OLLAMA_URL}/api/chat",
        json={
            "model": LLM_MODEL,
            "stream": False,
            "options": _options(temperature, repeat_penalty),
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
        },
        timeout=300,
    )
    r.raise_for_status()
    return r.json()["message"]["content"].strip()


def chat_stream(system: str, user: str, temperature: float = 0.1, repeat_penalty: float | None = None):
    """Yield text fragments as Ollama generates them."""
    import json

    with requests.post(
        f"{OLLAMA_URL}/api/chat",
        json={
            "model": LLM_MODEL,
            "stream": True,
            "options": _options(temperature, repeat_penalty),
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
        },
        stream=True,
        timeout=300,
    ) as r:
        r.raise_for_status()
        for line in r.iter_lines():
            if not line:
                continue
            d = json.loads(line)
            if d.get("message", {}).get("content"):
                yield d["message"]["content"]
            if d.get("done"):
                break
