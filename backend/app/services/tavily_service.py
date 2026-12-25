from __future__ import annotations

import logging
import time
from dataclasses import dataclass
from typing import List, Optional

from tavily import TavilyClient

from app.config import Settings
from app.exceptions import AppError
from app.storage.policy_cache import PolicyResearchCache
from app.utils.date_calculator import get_today_india
from app.utils.source_validator import sanitize_untrusted_text

logger = logging.getLogger(__name__)


@dataclass
class RawSearchResult:
    title: str
    url: str
    content: str
    score: float = 0.0
    query: str = ""
    from_cache: bool = False
    retrieval_date: str = ""


class TavilyService:
    """Wrapper around tavily-python with non-PII policy caching, retries, and safety limits."""

    def __init__(self, settings: Settings, cache: Optional[PolicyResearchCache] = None) -> None:
        self._settings = settings
        self._client: Optional[TavilyClient] = None
        self._cache = cache

    @property
    def is_configured(self) -> bool:
        return self._settings.tavily_configured

    def _get_client(self) -> TavilyClient:
        if not self._settings.tavily_configured:
            raise AppError(
                503,
                "TAVILY_NOT_CONFIGURED",
                "Tavily API key is not configured on the backend. Add TAVILY_API_KEY in backend/.env or enable DEMO_MODE=true.",
            )
        if self._client is None:
            self._client = TavilyClient(api_key=self._settings.tavily_api_key)
        return self._client

    def search(
        self,
        query: str,
        *,
        max_results: int = 5,
        include_domains: Optional[List[str]] = None,
        search_depth: str = "advanced",
        use_cache: bool = True,
        force_refresh: bool = False,
    ) -> List[RawSearchResult]:
        safe_query = sanitize_untrusted_text(query, max_length=300)
        if not safe_query:
            return []

        def _fetch() -> tuple[str, List[dict]]:
            client = self._get_client()
            params = {
                "query": safe_query,
                "search_depth": search_depth,
                "max_results": min(max(1, max_results), 8),
                "include_answer": False,
                "include_raw_content": False,
                "timeout": self._settings.tavily_timeout_seconds,
            }
            if include_domains:
                params["include_domains"] = include_domains[:6]

            attempts = max(1, self._settings.max_retries + 1)
            last_exc: Optional[Exception] = None
            today_str = get_today_india().isoformat()

            for attempt in range(attempts):
                try:
                    response = client.search(**params)
                    raw_items = response.get("results", []) if isinstance(response, dict) else []
                    cache_payload: List[dict] = []
                    for item in raw_items:
                        if not isinstance(item, dict):
                            continue
                        url = str(item.get("url") or "").strip()
                        title = sanitize_untrusted_text(str(item.get("title") or ""), max_length=220)
                        content = sanitize_untrusted_text(str(item.get("content") or ""), max_length=1200)
                        if not url or not title:
                            continue
                        try:
                            score = float(item.get("score") or 0.0)
                        except (TypeError, ValueError):
                            score = 0.0
                        cache_payload.append({"title": title, "url": url, "content": content, "score": score})
                    return today_str, cache_payload
                except Exception as exc:
                    last_exc = exc
                    msg = str(exc).lower()
                    if "429" in msg or "rate limit" in msg:
                        if attempt < attempts - 1:
                            time.sleep(0.8 * (2 ** attempt))
                            continue
                        raise AppError(
                            429,
                            "TAVILY_RATE_LIMITED",
                            "Warranty search rate limit reached. Please wait briefly and retry.",
                            retryable=True,
                        ) from exc
                    if "timeout" in msg or "503" in msg or "502" in msg or "504" in msg:
                        if attempt < attempts - 1:
                            time.sleep(0.8 * (2 ** attempt))
                            continue
                    logger.warning("Tavily search error: %s", type(exc).__name__)
                    raise AppError(
                        502,
                        "TAVILY_SERVICE_ERROR",
                        "The warranty research service (Tavily) could not complete the search. Please verify TAVILY_API_KEY and retry.",
                        retryable=True,
                    ) from exc

            logger.warning("Tavily retries exhausted: %s", type(last_exc).__name__ if last_exc else "unknown")
            raise AppError(
                502,
                "TAVILY_SERVICE_ERROR",
                "Warranty research service is temporarily unavailable. Please try again.",
                retryable=True,
            )

        if use_cache and self._cache is not None:
            from_cache, retrieval_date, items = self._cache.get_or_fetch(
                safe_query,
                include_domains,
                search_depth,
                _fetch,
                force_refresh=force_refresh,
            )
        else:
            from_cache = False
            retrieval_date, items = _fetch()

        return [
            RawSearchResult(
                title=i["title"],
                url=i["url"],
                content=i["content"],
                score=i["score"],
                query=safe_query,
                from_cache=from_cache,
                retrieval_date=retrieval_date,
            )
            for i in items
        ]
