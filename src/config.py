import os

DB_DSN = os.getenv("DATABASE_URL", "postgresql://resume:resume@localhost:5433/resumebot")
OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434")
EMBED_MODEL = os.getenv("EMBED_MODEL", "nomic-embed-text")  # 768-dim
EMBED_DIM = 768
LLM_MODEL = os.getenv("LLM_MODEL", "llama3.1:8b")  # open-source (Meta Llama 3.1)

TOP_K = int(os.getenv("TOP_K", "6"))
# Cosine similarity floor (1.0 = identical). Chunks below this are discarded; if nothing
# survives, the bot refuses to answer instead of guessing. Tune with `python -m src.bot --debug`.
SIM_THRESHOLD = float(os.getenv("SIM_THRESHOLD", "0.45"))

MAX_CHUNK_CHARS = 700
OVERLAP_ITEMS = 1  # bullets/sentences repeated between adjacent sub-chunks
ROAST_MIN_CHARS = 300
ROAST_TEMPERATURE = float(os.getenv("ROAST_TEMPERATURE", "0.7"))  # was 0.9: too erratic on an 8B model
ROAST_REPEAT_PENALTY = float(os.getenv("ROAST_REPEAT_PENALTY", "1.15"))  # stops phrase loops
