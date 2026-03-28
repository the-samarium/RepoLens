"""
Shared LangChain ChatOllama setup for M1, M2, and B3.

Run Ollama locally (https://ollama.com), pull a model, then point this app at it.

Environment:
  OLLAMA_BASE_URL  — default http://127.0.0.1:11434
  OLLAMA_MODEL     — default llama3.2 (use whatever you pulled, e.g. codellama, qwen2.5-coder)
  OLLAMA_NUM_CTX   — optional context window (e.g. 8192, 32768)
"""

from __future__ import annotations

import os


def get_chat_ollama(
    *,
    temperature: float = 0.0,
    num_predict: int | None = None,
):
    """
    Build a ChatOllama instance. `num_predict` caps generation length (Ollama API field).
    """
    from langchain_ollama import ChatOllama

    model = os.environ.get("OLLAMA_MODEL", "glm-5:cloud")
    base_url = os.environ.get("OLLAMA_BASE_URL", "http://127.0.0.1:11434")

    kwargs: dict = {
        "model": model,
        "base_url": base_url,
        "temperature": temperature,
    }

    num_ctx = os.environ.get("OLLAMA_NUM_CTX")
    if num_ctx:
        kwargs["num_ctx"] = int(num_ctx)
    if num_predict is not None:
        kwargs["num_predict"] = num_predict

    return ChatOllama(**kwargs)
