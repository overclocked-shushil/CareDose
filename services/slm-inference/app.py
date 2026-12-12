from __future__ import annotations

import asyncio
import logging
import os
import re
import time
import uuid
from contextlib import asynccontextmanager
from typing import Any, Optional

import torch
from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel, Field

MODEL_ID = "Falconsai/medical_summarization"
MAX_INPUT_CHARS = 8000
MIN_WORDS_FOR_SUMMARY = 30
MAX_CHUNK_TOKENS = 400
REQUEST_TIMEOUT_SECONDS = 30.0
MAX_CONCURRENCY = max(1, int(os.environ.get("SLM_MAX_CONCURRENCY", "2")))

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger("slm-inference")


class SummarizeRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=MAX_INPUT_CHARS)
    max_new_tokens: int = Field(default=100, ge=40, le=200)
    min_new_tokens: int = Field(default=15, ge=5, le=100)


class SummarizeResponse(BaseModel):
    summary: str
    summarized: bool
    model: str
    chunks: int
    latency_ms: int


class ModelHolder:
    def __init__(self) -> None:
        self.tokenizer: Any = None
        self.model: Any = None
        self.loaded: bool = False
        self.load_error: Optional[str] = None
        self.semaphore = asyncio.Semaphore(MAX_CONCURRENCY)

    def load(self) -> None:
        if self.loaded and self.model is not None and self.tokenizer is not None:
            return
        try:
            from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

            self.tokenizer = AutoTokenizer.from_pretrained(MODEL_ID)
            self.model = AutoModelForSeq2SeqLM.from_pretrained(MODEL_ID)
            self.model.eval()
            self.loaded = True
            self.load_error = None
            logger.info("model_loaded model=%s", MODEL_ID)
        except Exception as exc:  # pragma: no cover - startup failure path
            self.loaded = False
            self.load_error = str(exc)
            logger.error("model_load_failed model=%s error=%s", MODEL_ID, exc)


holder = ModelHolder()


def split_into_chunks(text: str, tokenizer: Any, max_tokens: int = MAX_CHUNK_TOKENS) -> list[str]:
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", text.strip()) if s.strip()]
    if not sentences:
        return [text.strip()]

    chunks: list[str] = []
    current_sentences: list[str] = []
    current_tokens = 0

    for sentence in sentences:
        token_count = len(tokenizer.encode(sentence, add_special_tokens=False))
        if current_sentences and current_tokens + token_count > max_tokens:
            chunks.append(" ".join(current_sentences))
            current_sentences = [sentence]
            current_tokens = token_count
        else:
            current_sentences.append(sentence)
            current_tokens += token_count

    if current_sentences:
        chunks.append(" ".join(current_sentences))

    return chunks


def _generate_chunk_summary(
    chunk: str,
    tokenizer: Any,
    model: Any,
    max_new_tokens: int,
    min_new_tokens: int,
) -> str:
    prefixed = f"summarize: {chunk}"
    inputs = tokenizer(
        prefixed,
        return_tensors="pt",
        truncation=True,
        max_length=512,
    )
    with torch.inference_mode():
        output_ids = model.generate(
            **inputs,
            num_beams=4,
            no_repeat_ngram_size=3,
            repetition_penalty=1.15,
            early_stopping=True,
            do_sample=False,
            max_new_tokens=max_new_tokens,
            min_new_tokens=min(min_new_tokens, max_new_tokens),
        )
    return str(tokenizer.decode(output_ids[0], skip_special_tokens=True)).strip()


def run_summarization(
    text: str,
    max_new_tokens: int,
    min_new_tokens: int,
) -> tuple[str, bool, int]:
    words = text.strip().split()
    if len(words) < MIN_WORDS_FOR_SUMMARY:
        return text.strip(), False, 0

    if not holder.loaded or holder.model is None or holder.tokenizer is None:
        raise HTTPException(status_code=503, detail="SLM model is not loaded")

    chunks = split_into_chunks(text, holder.tokenizer, MAX_CHUNK_TOKENS)
    summaries = [
        _generate_chunk_summary(
            chunk,
            holder.tokenizer,
            holder.model,
            max_new_tokens,
            min_new_tokens,
        )
        for chunk in chunks
    ]
    joined = " ".join(part for part in summaries if part).strip()
    return joined, True, len(chunks)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if os.environ.get("SLM_SKIP_STARTUP_LOAD", "0") != "1":
        holder.load()
    yield


app = FastAPI(title="CareDose SLM Inference Service", version="0.1.0", lifespan=lifespan)


@app.get("/health")
async def health() -> dict[str, Any]:
    return {
        "status": "ok" if holder.loaded else "degraded",
        "model": MODEL_ID,
        "loaded": holder.loaded,
        "max_concurrency": MAX_CONCURRENCY,
    }


@app.get("/ready")
async def ready() -> dict[str, Any]:
    if not holder.loaded or holder.model is None or holder.tokenizer is None:
        raise HTTPException(status_code=503, detail="SLM model is not loaded")
    return {"ready": True, "model": MODEL_ID}


@app.post("/summarize", response_model=SummarizeResponse)
async def summarize(payload: SummarizeRequest, request: Request) -> SummarizeResponse:
    request_id = request.headers.get("x-request-id", str(uuid.uuid4()))
    started = time.perf_counter()

    if payload.min_new_tokens > payload.max_new_tokens:
        raise HTTPException(status_code=422, detail="min_new_tokens must be <= max_new_tokens")

    async with holder.semaphore:
        try:
            summary, summarized, chunk_count = await asyncio.wait_for(
                asyncio.to_thread(
                    run_summarization,
                    payload.text,
                    payload.max_new_tokens,
                    payload.min_new_tokens,
                ),
                timeout=REQUEST_TIMEOUT_SECONDS,
            )
        except asyncio.TimeoutError as exc:
            latency_ms = int((time.perf_counter() - started) * 1000)
            logger.warning(
                "summarize_timeout request_id=%s input_len=%d latency_ms=%d status=504",
                request_id,
                len(payload.text),
                latency_ms,
            )
            raise HTTPException(status_code=504, detail="Summarization timed out") from exc

    latency_ms = int((time.perf_counter() - started) * 1000)
    logger.info(
        "summarize_ok request_id=%s input_len=%d output_len=%d chunks=%d summarized=%s latency_ms=%d status=200",
        request_id,
        len(payload.text),
        len(summary),
        chunk_count,
        summarized,
        latency_ms,
    )
    return SummarizeResponse(
        summary=summary,
        summarized=summarized,
        model=MODEL_ID,
        chunks=chunk_count,
        latency_ms=latency_ms,
    )
