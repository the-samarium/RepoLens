"""
Hard cap on outbound LLM calls per repository analysis.

Default: 8 (room for M2 + B3 + several M1 fallbacks; raise/lower via env).
M1 folder fallback is skipped unless the budget allows room after
reserving one call for B3.

Override with env: MAX_LLM_CALLS=0|1|2|...
"""

from __future__ import annotations

import os


class LLMBudget:
    """Tracks consumed LLM calls against a maximum."""

    def __init__(self, max_calls: int) -> None:
        if max_calls < 0:
            raise ValueError("max_calls must be >= 0")
        self._max = max_calls
        self._used = 0

    def remaining(self) -> int:
        return max(0, self._max - self._used)

    def used(self) -> int:
        return self._used

    def try_consume(self, n: int = 1) -> bool:
        if n <= 0:
            return True
        if self._used + n <= self._max:
            self._used += n
            return True
        return False


def budget_from_env() -> LLMBudget:
    raw = os.getenv("MAX_LLM_CALLS", "8").strip()
    try:
        n = int(raw)
    except ValueError:
        n = 8
    return LLMBudget(max(0, n))
