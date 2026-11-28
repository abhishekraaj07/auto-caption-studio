from __future__ import annotations

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Ensure backend root is importable
BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.models import CaptionPage, CaptionStyle, WordToken
from app.captions import (
    format_ass_time,
    format_srt_time,
    generate_ass,
    generate_srt,
    generate_vtt,
    group_words_into_pages,
    hex_to_ass_color,
)
from app.main import app


def test_hex_to_ass_color_converts_rgb_to_bgr():
    assert hex_to_ass_color("#FFE45E") == "&H005EE4FF&"
    assert hex_to_ass_color("#FFFFFF") == "&H00FFFFFF&"
    assert hex_to_ass_color("#000000") == "&H00000000&"
    assert hex_to_ass_color("#FF0000") == "&H000000FF&"


def test_time_formatters():
    assert format_srt_time(0) == "00:00:00,000"
    assert format_srt_time(3723456) == "01:02:03,456"
    assert format_ass_time(0) == "0:00:00.00"
    assert format_ass_time(65432) == "0:01:05.43"


def test_group_words_into_pages_respects_max_words_and_gaps():
    tokens = [
        WordToken(text="This", startMs=100, endMs=300),
        WordToken(text="is", startMs=320, endMs=450),
        WordToken(text="CapCut", startMs=460, endMs=800),
        WordToken(text="style", startMs=820, endMs=1100),
        # Long pause -> should start a new page even if under max_words
        WordToken(text="captions!", startMs=2200, endMs=2700),
    ]
    pages = group_words_into_pages(tokens, max_words=3, max_gap_ms=550)
    assert len(pages) == 3
    assert [w.text for w in pages[0].words] == ["This", "is", "CapCut"]
    assert pages[0].startMs == 100
    assert pages[0].endMs == 800
    assert [w.text for w in pages[1].words] == ["style"]
    assert [w.text for w in pages[2].words] == ["captions!"]


def test_generate_srt_and_vtt_output():
    pages = [
        CaptionPage(
            id="p1",
            startMs=500,
            endMs=1500,
            words=[
                WordToken(text="Hello", startMs=500, endMs=950),
                WordToken(text="world", startMs=950, endMs=1500),
            ],
        )
    ]
    srt = generate_srt(pages, uppercase=True)
    assert "1\n00:00:00,500 --> 00:00:01,500\nHELLO WORLD" in srt

    vtt = generate_vtt(pages, uppercase=False)
    assert vtt.startswith("WEBVTT")
    assert "00:00:00.500 --> 00:00:01.500\nHello world" in vtt


def test_generate_ass_contains_word_level_active_highlight_and_pop():
    pages = [
        CaptionPage(
            id="p1",
            startMs=100,
            endMs=900,
            words=[
                WordToken(text="Watch", startMs=100, endMs=450),
                WordToken(text="this", startMs=450, endMs=900),
            ],
        )
    ]
    style = CaptionStyle(
        preset="hormozi",
        fontSize=72,
        activeColor="#FFE45E",
        baseColor="#FFFFFF",
        uppercase=True,
        positionY=68,
    )
    ass = generate_ass(pages, style, width=1080, height=1920)
    assert "PlayResX: 1080" in ass
    assert "PlayResY: 1920" in ass
    # Two Dialogue lines for the 2 active word windows
    dialogue_lines = [line for line in ass.splitlines() if line.startswith("Dialogue:")]
    assert len(dialogue_lines) == 2
    # Active color BGR for #FFE45E should appear
    assert "&H005EE4FF&" in dialogue_lines[0]
    assert "WATCH" in dialogue_lines[0]
    assert "THIS" in dialogue_lines[1]
    # Pop animation tag \t should be present
    assert "\\t(" in dialogue_lines[0]


def test_health_and_missing_job_404():
    client = TestClient(app)
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    invalid = client.get("/api/jobs/nonexistent-id")
    assert invalid.status_code == 400

    missing = client.get("/api/jobs/abcdef123456")
    assert missing.status_code == 404
