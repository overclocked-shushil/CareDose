import os
import sys
from contextlib import nullcontext
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

os.environ["SLM_SKIP_STARTUP_LOAD"] = "1"
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

if "torch" not in sys.modules:
    sys.modules["torch"] = SimpleNamespace(inference_mode=lambda: nullcontext())  # type: ignore[assignment]

import app as slm_app  # noqa: E402


class FakeTokenizer:
    def encode(self, text: str, add_special_tokens: bool = False) -> list[int]:
        # 1 token per word for deterministic chunking tests
        return [1] * len(text.split())

    def __call__(self, text: str, **_kwargs):
        return {"input_ids": [[1, 2, 3]]}

    def decode(self, token_ids, skip_special_tokens: bool = True) -> str:
        return "Resident ate lunch and rested comfortably."


class FakeModel:
    def __init__(self) -> None:
        self.calls: list[dict] = []

    def generate(self, **kwargs):
        self.calls.append(kwargs)
        return [[10, 11, 12]]


@pytest.fixture(autouse=True)
def mock_model():
    slm_app.holder.tokenizer = FakeTokenizer()
    slm_app.holder.model = FakeModel()
    slm_app.holder.loaded = True
    yield
    slm_app.holder.loaded = False


def test_health_reports_loaded():
    client = TestClient(slm_app.app)
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["loaded"] is True
    assert body["model"] == "Falconsai/medical_summarization"


def test_short_note_passthrough():
    client = TestClient(slm_app.app)
    short_note = "Resident took morning medicines at 08:00 and rested well."
    res = client.post("/summarize", json={"text": short_note})
    assert res.status_code == 200
    body = res.json()
    assert body["summarized"] is False
    assert body["summary"] == short_note
    assert body["chunks"] == 0


def test_long_note_chunking_and_generation():
    client = TestClient(slm_app.app)
    # 500 words across 25 sentences -> forces >1 chunk at 400 tokens
    sentence = "Resident drank water and walked in the courtyard without any discomfort during the afternoon check. "
    long_note = (sentence * 30).strip()
    res = client.post("/summarize", json={"text": long_note, "max_new_tokens": 80, "min_new_tokens": 15})
    assert res.status_code == 200
    body = res.json()
    assert body["summarized"] is True
    assert body["chunks"] >= 2
    assert body["model"] == "Falconsai/medical_summarization"
    assert len(body["summary"]) > 0
    assert slm_app.holder.model.calls[0]["num_beams"] == 4
    assert slm_app.holder.model.calls[0]["do_sample"] is False


def test_input_size_rejection():
    client = TestClient(slm_app.app)
    too_long = "a" * 8001
    res = client.post("/summarize", json={"text": too_long})
    assert res.status_code == 422
