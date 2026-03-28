"""LLM backend selection (Gemini API vs local Ollama)."""

import os


def use_ollama_backend() -> bool:
    """Set USE_OLLAMA=true in .env to route M1/M2/B3 through Ollama."""
    return os.environ.get("USE_OLLAMA", "").strip().lower() in ("1", "true", "yes")
