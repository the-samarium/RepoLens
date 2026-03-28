# b3/repo_summarizer.py

"""
B3 — Intelligent Repository Summary.

Set USE_OLLAMA=true for Ollama; otherwise Gemini. See llm_config.py.
"""

from __future__ import annotations

import os
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from llm_budget import LLMBudget

from dotenv import load_dotenv
from langchain_core.prompts import ChatPromptTemplate

load_dotenv()

from llm_config import use_ollama_backend

B3_PROMPT = ChatPromptTemplate.from_messages([
    (
        "system",
        "You are a senior software architect writing a concise technical "
        "briefing for a developer who is about to work on an unfamiliar "
        "codebase for the first time. Your summary must be exactly one "
        "paragraph of 4 to 6 sentences. Do not use bullet points or "
        "numbered lists. Write in plain English that any developer can "
        "understand immediately. Be specific — mention actual file names, "
        "framework names, and architectural patterns."
    ),
    (
        "human",
        """Based on the following analysis of a GitHub repository, write a
one-paragraph intelligent summary covering: the tech stack, the architectural
pattern, the entry point and startup behaviour, the most critical files, and
any notable observations about code structure or quality.

=== REPOSITORY ===
URL: {repo_url}
Language: {language}
Total files analysed: {total_files}
Detected architecture: {architecture_hint}

=== FOLDER STRUCTURE ===
{folder_summary}

=== ENTRY POINT AND EXECUTION FLOW ===
Entry file: {entry_file}
Confidence: {confidence}
Manifest declared: {manifest_declared}
{execution_flow}

=== DEPENDENCY ANALYSIS ===
Total dependency edges: {total_edges}
Critical files (most imported):
{critical_files}
Circular dependencies: {cycles}

Write the paragraph now. Start directly with the project description."""
    ),
])


def _build_chain_gemini():
    from langchain_google_genai import ChatGoogleGenerativeAI

    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        raise EnvironmentError("GEMINI_API_KEY not found in .env file")

    model = ChatGoogleGenerativeAI(
        model="gemini-2.0-flash",
        google_api_key=api_key,
        temperature=0,
    )
    return B3_PROMPT | model


def _build_chain_ollama():
    from ollama_llm import get_chat_ollama

    model = get_chat_ollama(temperature=0, num_predict=1024)
    return B3_PROMPT | model


def _build_chain():
    if use_ollama_backend():
        print("  [Backend: Ollama via LangChain]")
        return _build_chain_ollama()
    print("  [Backend: Gemini via LangChain]")
    return _build_chain_gemini()


def build_template_summary(
    repo_url:  str,
    m1_result: dict,
    m2_result: dict,
    m3_result: dict,
) -> str:
    """No-LLM executive summary from structured pipeline outputs."""
    arch = m1_result.get("architecture_hint", "Unknown")
    lang = m2_result.get("language", "unknown")
    entry = m2_result.get("entry_file") or "not detected"
    total_f = m3_result["graph_stats"].get("total_files", 0)
    edges = m3_result["graph_stats"].get("total_edges", 0)
    critical = m3_result["graph_stats"].get("critical_files", [])[:3]
    crit_txt = ", ".join(f"{fp}" for fp, _ in critical) if critical else "none highlighted"
    cycles = m3_result["graph_stats"].get("cycles", [])
    cycle_txt = f"{len(cycles)} cycle(s)" if cycles else "no circular dependencies"

    return (
        f"This repository ({lang}, architecture hint: {arch}) has {total_f} analysed file(s) "
        f"with {edges} dependency edge(s). The detected entry is `{entry}`. "
        f"Most-imported modules include: {crit_txt}. Graph health: {cycle_txt}. "
        f"Folder-level detail is in the M1 tab; execution notes in M2. "
        f"(Template summary — no LLM call.)"
    )


def generate_summary(
    repo_url:  str,
    m1_result: dict,
    m2_result: dict,
    m3_result: dict,
    llm_budget: LLMBudget | None = None,
) -> str:
    if llm_budget is not None and not llm_budget.try_consume(1):
        print("  B3: LLM budget exhausted — template summary")
        return build_template_summary(repo_url, m1_result, m2_result, m3_result)

    chain = _build_chain()

    folder_lines = [
        f"  {folder}/ — {info['description']}"
        for folder, info in m1_result.get("folder_tree", {}).items()
    ]
    folder_summary = "\n".join(folder_lines) or "No folders analysed"

    critical_lines = [
        f"  {fp} (imported by {deg} file(s))"
        for fp, deg in m3_result["graph_stats"].get("critical_files", [])[:5]
    ]
    critical_files_text = "\n".join(critical_lines) or "None identified"

    cycles = m3_result["graph_stats"].get("cycles", [])
    cycles_text = (
        f"{len(cycles)} circular dependencies detected"
        if cycles
        else "None — clean architecture"
    )

    print("  Calling B3 repository summary...")

    response = chain.invoke({
        "repo_url":          repo_url,
        "language":          m2_result.get("language", "unknown"),
        "total_files":       m3_result["graph_stats"].get("total_files", 0),
        "architecture_hint": m1_result.get("architecture_hint", "Unknown"),
        "folder_summary":    folder_summary,
        "entry_file":        m2_result.get("entry_file", "unknown"),
        "confidence":        m2_result.get("confidence", "unknown"),
        "manifest_declared": str(m2_result.get("manifest_declared", False)),
        "execution_flow":    m2_result.get("explanation", ""),
        "total_edges":       m3_result["graph_stats"].get("total_edges", 0),
        "critical_files":    critical_files_text,
        "cycles":            cycles_text,
    })

    content = response.content
    if isinstance(content, list):
        summary = " ".join(
            block.get("text", "") if isinstance(block, dict) else str(block)
            for block in content
        ).strip()
    else:
        summary = content.strip()

    if "<|im_start|>assistant\n" in summary:
        summary = summary.split("<|im_start|>assistant\n")[-1]
    summary = summary.replace("`</think>`", "").strip()

    return summary
