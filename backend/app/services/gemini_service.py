from __future__ import annotations

import logging
import time
from typing import Any, List, Optional, Type, TypeVar

from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import BaseModel, ValidationError

from app.config import Settings
from app.exceptions import AppError

logger = logging.getLogger(__name__)

T = TypeVar("T", bound=BaseModel)


class GeminiService:
    """Thin, reliable wrapper around the official google-genai SDK."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._client: Optional[genai.Client] = None

    @property
    def is_configured(self) -> bool:
        return self._settings.gemini_configured

    def _get_client(self) -> genai.Client:
        if not self._settings.gemini_configured:
            raise AppError(
                503,
                "GEMINI_NOT_CONFIGURED",
                "Gemini API key is not configured on the backend. Add GEMINI_API_KEY in backend/.env or enable DEMO_MODE=true.",
            )
        if self._client is None:
            http_options = types.HttpOptions(
                timeout=int(self._settings.gemini_timeout_seconds * 1000)
            )
            self._client = genai.Client(
                api_key=self._settings.gemini_api_key,
                http_options=http_options,
            )
        return self._client

    def generate_structured(
        self,
        *,
        system_prompt: str,
        user_parts: List[Any],
        response_schema: Type[T],
        temperature: float = 0.1,
        max_output_tokens: int = 2048,
    ) -> T:
        client = self._get_client()
        config = types.GenerateContentConfig(
            system_instruction=system_prompt,
            temperature=temperature,
            max_output_tokens=max_output_tokens,
            response_mime_type="application/json",
            response_schema=response_schema,
        )

        last_error: Optional[Exception] = None
        attempts = max(1, self._settings.max_retries + 1)

        for attempt in range(attempts):
            try:
                response = client.models.generate_content(
                    model=self._settings.gemini_model,
                    contents=user_parts,
                    config=config,
                )
                raw_text = (getattr(response, "text", None) or "").strip()
                if not raw_text:
                    raise AppError(
                        502,
                        "GEMINI_EMPTY_RESPONSE",
                        "The AI service returned an empty response. Please try again.",
                    )
                try:
                    return response_schema.model_validate_json(raw_text)
                except ValidationError as exc:
                    logger.warning("Gemini returned JSON failing schema validation: %s", exc.errors()[:2])
                    raise AppError(
                        502,
                        "GEMINI_INVALID_OUTPUT",
                        "The AI service returned an unexpected format. Please try again.",
                    ) from exc

            except AppError:
                raise
            except genai_errors.APIError as exc:
                last_error = exc
                status = getattr(exc, "code", None)
                if status == 429:
                    if attempt < attempts - 1:
                        time.sleep(0.8 * (2 ** attempt))
                        continue
                    raise AppError(
                        429,
                        "GEMINI_RATE_LIMITED",
                        "The AI service rate limit was reached. Please wait briefly and retry.",
                    ) from exc
                if status in (500, 502, 503, 504) and attempt < attempts - 1:
                    time.sleep(0.8 * (2 ** attempt))
                    continue
                logger.warning("Gemini APIError (status=%s)", status)
                raise AppError(
                    502,
                    "GEMINI_SERVICE_ERROR",
                    "The Gemini AI service could not complete this request. Please check your API key/model configuration and retry.",
                ) from exc
            except TimeoutError as exc:
                last_error = exc
                if attempt < attempts - 1:
                    time.sleep(0.6 * (2 ** attempt))
                    continue
                raise AppError(
                    502,
                    "GEMINI_TIMEOUT",
                    "The AI service timed out. Please try again.",
                ) from exc
            except Exception as exc:
                last_error = exc
                name = type(exc).__name__
                if "timeout" in name.lower() or "timed out" in str(exc).lower():
                    if attempt < attempts - 1:
                        time.sleep(0.6 * (2 ** attempt))
                        continue
                    raise AppError(
                        502,
                        "GEMINI_TIMEOUT",
                        "The AI service timed out. Please try again.",
                    ) from exc
                logger.warning("Unexpected Gemini failure: %s", name)
                raise AppError(
                    502,
                    "GEMINI_SERVICE_ERROR",
                    "Unable to reach the Gemini AI service right now. Please try again.",
                ) from exc

        logger.warning("Gemini retries exhausted: %s", type(last_error).__name__ if last_error else "unknown")
        raise AppError(
            502,
            "GEMINI_SERVICE_ERROR",
            "The AI service is temporarily unavailable. Please try again.",
        )

    @staticmethod
    def build_bytes_part(data: bytes, mime_type: str) -> Any:
        return types.Part.from_bytes(data=data, mime_type=mime_type)
