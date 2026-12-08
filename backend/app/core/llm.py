"""
Optional Claude client. Every feature that uses it has an offline fallback, so the app works
without a key; with ANTHROPIC_API_KEY set (in .env or the environment) answers and scoring use Claude.
"""

import logging
import os
from functools import lru_cache

import anthropic

from app.core.config import settings

log = logging.getLogger(__name__)

# Server-side fallback: if the main model declines, the API re-runs the request on a suitable model.
FALLBACK_BETA = "server-side-fallback-2026-07-01"
# Sirf in models pe server-side fallback chalta hai. Haiku jaise models pe ye params bhejo to request 400 deti hai.
_FALLBACK_MODELS = {"claude-fable-5-2", "claude-fable-5-1", "claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5"}


def fallback_params(model: str) -> dict:
    """Request mein jodne ke liye: **fallback_params(model)"""
    if model in _FALLBACK_MODELS:
        return {"betas": [FALLBACK_BETA], "fallbacks": "default"}
    return {}


@lru_cache
def get_client() -> anthropic.Anthropic | None:
    if settings.llm_mode == "off":
        return None
    key = settings.anthropic_api_key or os.environ.get("ANTHROPIC_API_KEY")
    if not key:
        return None
    return anthropic.Anthropic(api_key=key, max_retries=2, timeout=90.0)


def llm_enabled() -> bool:
    return get_client() is not None
