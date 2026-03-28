# m2/flow_explainer.py

"""
Phase 3 of the M2 pipeline: Execution Flow Explanation.

Set USE_OLLAMA=true for Ollama; otherwise Gemini. See llm_config.py.
"""

import os
from dotenv import load_dotenv
from langchain_core.prompts import ChatPromptTemplate

load_dotenv()

from llm_config import use_ollama_backend

FLOW_PROMPT = ChatPromptTemplate.from_messages([
    (
        "system",
        "You are a senior software architect helping a new developer "
        "understand an unfamiliar codebase. Be concise, precise, and "
        "focus on high-level behaviour rather than implementation details."
    ),
    (
        "human",
        """Analyse the entry point file of a {language} project and 
describe its execution flow in plain English.

=== ENTRY POINT FILE ===
Filename: {entry_file}

Source code:
```
{source_code}
```

=== DIRECT DEPENDENCIES (from static import analysis) ===
{deps_text}

=== YOUR TASK ===
Describe what happens when this application starts up, step by step.
Focus on: what gets loaded, what gets connected, what gets registered,
and what starts listening or running.

Produce your response in EXACTLY this format, no extra commentary:

Entry Point: {entry_file}
Execution Flow:
  {entry_file} <first thing it does>
  → <second step>
  → <third step>
  → <continue for each meaningful startup action>"""
    ),
])


def _build_chain_gemini():
    from langchain_google_genai import ChatGoogleGenerativeAI

    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        raise EnvironmentError(
            "GEMINI_API_KEY not found. Make sure your .env file exists "
            "at the project root and contains: GEMINI_API_KEY=your_key_here"
        )

    model = ChatGoogleGenerativeAI(
        model="gemini-2.0-flash",
        google_api_key=api_key,
        temperature=0.2,
    )

    return FLOW_PROMPT | model


def _build_chain_ollama():
    from ollama_llm import get_chat_ollama

    model = get_chat_ollama(temperature=0.2, num_predict=1024)
    return FLOW_PROMPT | model


def _build_chain():
    if use_ollama_backend():
        print("  [Backend: Ollama via LangChain]")
        return _build_chain_ollama()
    print("  [Backend: Gemini via LangChain]")
    return _build_chain_gemini()


def explain_flow(
    entry_file: str,
    source_bytes: bytes,
    language: str,
    first_level_deps: list[str],
) -> dict:
    chain = _build_chain()

    source_code = source_bytes.decode("utf-8", errors="ignore")
    deps_text = (
        "\n".join(f"  - {dep}" for dep in first_level_deps)
        if first_level_deps
        else "  (no local dependencies detected)"
    )

    print(f"  Running inference for '{entry_file}'...")

    response = chain.invoke({
        "entry_file":  entry_file,
        "language":    language,
        "source_code": source_code,
        "deps_text":   deps_text,
    })

    content = response.content
    if isinstance(content, list):
        explanation_text = " ".join(
            block.get("text", "") if isinstance(block, dict) else str(block)
            for block in content
        ).strip()
    else:
        explanation_text = content.strip()

    if "<|im_start|>assistant\n" in explanation_text:
        explanation_text = explanation_text.split("<|im_start|>assistant\n")[-1]
    explanation_text = explanation_text.replace("`</think>`", "").strip()

    return {
        "entry_file":       entry_file,
        "language":         language,
        "explanation":      explanation_text,
        "first_level_deps": first_level_deps,
    }


if __name__ == "__main__":
    import sys

    sys.path.insert(0, ".")

    from mock_data.mock_repo import MOCK_REPO_FILES

    label = "Ollama" if use_ollama_backend() else "Gemini"
    print(f"Testing Phase 3: Flow Explanation via {label}")
    print("=" * 55)

    result = explain_flow(
        entry_file="server.js",
        source_bytes=MOCK_REPO_FILES["server.js"],
        language="javascript",
        first_level_deps=[
            "config/db.config.js",
            "routes/auth.routes.js",
            "routes/user.routes.js",
        ],
    )

    print("\n=== MODEL OUTPUT ===")
    print(result["explanation"])
