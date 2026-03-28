# m1/folder_explainer.py

"""
Tier 3 of M1's folder analysis: LLM fallback for unrecognised folders.

Set USE_OLLAMA=true in .env for Ollama; otherwise Gemini (GEMINI_API_KEY).
Ollama: OLLAMA_BASE_URL, OLLAMA_MODEL, optional OLLAMA_NUM_CTX.

Changed: explain_folders_batch() sends ALL unknown folders in ONE LLM call
instead of one call per folder.
"""

import os
import re
from dotenv import load_dotenv
from langchain_core.prompts import ChatPromptTemplate

load_dotenv()

from llm_config import use_ollama_backend

# ── Per-folder prompt (kept for backwards-compat / standalone tests) ──────────

FOLDER_PROMPT = ChatPromptTemplate.from_messages([
    (
        "system",
        "You are a senior software architect reviewing an unfamiliar codebase. "
        "Your job is to write clear, concise folder descriptions that help a new "
        "developer understand the project structure at a glance. "
        "Always respond with exactly one sentence. Never use bullet points. "
        "Never start with 'This folder' — start with a verb or noun directly."
    ),
    (
        "human",
        """A software project written in {language} has a folder called '{folder_name}'.

The files inside this folder are:
{file_list}

The detected project architecture is: {architecture_hint}

In exactly one sentence, describe what role this folder plays in the project.
Do not mention specific filenames. Focus on the folder's purpose and responsibility."""
    ),
])

# ── Batch prompt — ONE call for N unknown folders ────────────────────────────

BATCH_FOLDER_PROMPT = ChatPromptTemplate.from_messages([
    (
        "system",
        "You are a senior software architect reviewing an unfamiliar codebase. "
        "For each folder listed, write exactly ONE sentence describing its role in the project. "
        "Never start a sentence with 'This folder'. Start with a verb or noun. "
        "Do not use bullet points. "
        "Respond in EXACTLY this format for every folder, one per line:\n"
        "FOLDER: <folder_name> | DESCRIPTION: <one sentence>"
    ),
    (
        "human",
        """A {language} project (architecture: {architecture_hint}) has the following unrecognised folders.
For each folder, describe its purpose in exactly one sentence.

{folder_block}

Respond in EXACTLY this format, one line per folder:
FOLDER: <folder_name> | DESCRIPTION: <one sentence>"""
    ),
])


def _build_chain_gemini(prompt):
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
        temperature=0,
    )

    return prompt | model


def _build_chain_ollama(prompt, num_predict=256):
    from ollama_llm import get_chat_ollama

    model = get_chat_ollama(temperature=0, num_predict=num_predict)
    return prompt | model


def _build_chain(prompt, num_predict=256):
    if use_ollama_backend():
        print("  [Backend: Ollama via LangChain]")
        return _build_chain_ollama(prompt, num_predict=num_predict)
    print("  [Backend: Gemini via LangChain]")
    return _build_chain_gemini(prompt)


# ── Public API ────────────────────────────────────────────────────────────────

def explain_folder(
    folder_name:       str,
    files_inside:      list[str],
    language:          str = "javascript",
    architecture_hint: str = "Unknown",
) -> str:
    """Explain a SINGLE folder (kept for standalone tests / backwards compat)."""
    chain = _build_chain(FOLDER_PROMPT, num_predict=256)

    sample_files = files_inside[:10]
    file_list = "\n".join(f"  - {f}" for f in sample_files)
    if len(files_inside) > 10:
        file_list += f"\n  ... and {len(files_inside) - 10} more files"

    print(f"  Calling LLM for unrecognised folder: '{folder_name}'...")

    response = chain.invoke({
        "folder_name":       folder_name,
        "file_list":         file_list,
        "language":          language,
        "architecture_hint": architecture_hint,
    })

    return _clean(response.content)


def explain_folders_batch(
    unknown_folders: list[tuple[str, list[str]]],   # [(folder_display, [file, ...]), ...]
    language:          str = "javascript",
    architecture_hint: str = "Unknown",
) -> dict[str, str]:
    """
    Send ALL unknown folders to the LLM in ONE call.

    Returns a dict  {folder_display: description_sentence}
    for every folder that was passed in.
    Falls back to a heuristic string for any folder the LLM didn't mention.
    """
    if not unknown_folders:
        return {}

    # Build the block that goes inside the prompt
    lines = []
    for folder_display, files in unknown_folders:
        folder_name = folder_display.split("/")[-1].split("\\")[-1]
        sample = files[:8]
        file_part = ", ".join(sample)
        if len(files) > 8:
            file_part += f" ... +{len(files) - 8} more"
        lines.append(f"- {folder_name}/ (files: {file_part})")
    folder_block = "\n".join(lines)

    # One LLM call for all unknown folders
    num_predict = min(64 * len(unknown_folders) + 128, 2048)
    chain = _build_chain(BATCH_FOLDER_PROMPT, num_predict=num_predict)

    print(f"  [batch] Calling LLM for {len(unknown_folders)} unknown folder(s) in one shot...")

    response = chain.invoke({
        "language":          language,
        "architecture_hint": architecture_hint,
        "folder_block":      folder_block,
    })

    raw = _clean(response.content)

    # Parse  "FOLDER: xyz | DESCRIPTION: ..." lines
    result: dict[str, str] = {}
    pattern = re.compile(
        r"FOLDER\s*:\s*(?P<name>[^\|]+)\|\s*DESCRIPTION\s*:\s*(?P<desc>.+)",
        re.IGNORECASE,
    )
    for line in raw.splitlines():
        m = pattern.search(line)
        if m:
            found_name = m.group("name").strip().rstrip("/")
            desc       = m.group("desc").strip().strip('"').strip("'")
            # Match back to folder_display by last segment
            for folder_display, _ in unknown_folders:
                seg = folder_display.split("/")[-1].split("\\")[-1]
                if seg.lower() == found_name.lower():
                    result[folder_display] = desc
                    break

    # Fallback for any folder the LLM response didn't cover
    for folder_display, files in unknown_folders:
        if folder_display not in result:
            folder_name = folder_display.split("/")[-1].split("\\")[-1]
            n = len(files)
            result[folder_display] = (
                f"Project-specific area (`{folder_name}`, {n} file(s)); "
                "no standard folder pattern matched."
            )

    return result


# ── Helpers ───────────────────────────────────────────────────────────────────

def _clean(content) -> str:
    if isinstance(content, list):
        text = " ".join(
            block.get("text", "") if isinstance(block, dict) else str(block)
            for block in content
        ).strip()
    else:
        text = content.strip()

    if "<|im_start|>assistant\n" in text:
        text = text.split("<|im_start|>assistant\n")[-1]
    text = text.replace("`</think>`", "").strip()
    text = text.strip('"').strip("'").strip()
    return text


# ── Standalone test ───────────────────────────────────────────────────────────

if __name__ == "__main__":
    import sys

    sys.path.insert(0, ".")

    test_cases = [
        {
            "folder_name":  "orchestration",
            "files_inside": ["payment_saga.js", "order_workflow.js", "notification_flow.js"],
            "language":     "javascript",
            "architecture_hint": "MVC + Service",
        },
    ]

    label = "Ollama" if use_ollama_backend() else "Gemini"
    print(f"Testing folder_explainer.py via {label}")
    print("=" * 55)

    for case in test_cases:
        print(f"\nFolder: {case['folder_name']}/")
        description = explain_folder(**case)
        print(f"Description: {description}")
