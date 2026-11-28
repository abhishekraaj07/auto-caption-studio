from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, Field


class WordToken(BaseModel):
    """Single word with millisecond-accurate timing."""

    text: str
    startMs: int = Field(ge=0)
    endMs: int = Field(ge=0)


class CaptionPage(BaseModel):
    """A short 1-4 word page displayed together like CapCut / TikTok captions."""

    id: str
    startMs: int = Field(ge=0)
    endMs: int = Field(ge=0)
    words: list[WordToken]


PresetName = Literal["hormozi", "karaoke-pill", "neon", "minimal", "bounce"]


class CaptionStyle(BaseModel):
    """Visual styling configuration for CapCut-style captions."""

    preset: PresetName = "hormozi"
    fontFamily: str = "Montserrat"
    fontSize: int = Field(default=64, ge=20, le=140)
    activeColor: str = "#FFE45E"
    baseColor: str = "#FFFFFF"
    pillColor: str = "#6C5CE7"
    strokeColor: str = "#000000"
    strokeWidth: int = Field(default=5, ge=0, le=16)
    shadowDepth: int = Field(default=3, ge=0, le=12)
    uppercase: bool = True
    positionY: int = Field(default=68, ge=10, le=90)
    wordsPerPage: int = Field(default=3, ge=1, le=6)


class VideoMeta(BaseModel):
    """Probed video stream metadata."""

    width: int
    height: int
    durationMs: int
    fps: float


class TranscribeRequest(BaseModel):
    """Options for local faster-whisper transcription."""

    modelSize: Literal["tiny", "base", "small", "medium"] = "base"
    language: Optional[str] = None
    task: Literal["transcribe", "translate"] = "transcribe"
    wordsPerPage: int = Field(default=3, ge=1, le=6)


class ExportRequest(BaseModel):
    """Payload to render burned-in MP4 and sidecar subtitles."""

    pages: list[CaptionPage]
    style: CaptionStyle = Field(default_factory=CaptionStyle)


class JobInfo(BaseModel):
    """Job state returned to the frontend."""

    jobId: str
    filename: str
    status: Literal["uploaded", "transcribing", "transcribed", "exporting", "exported", "error"]
    meta: VideoMeta
    pages: list[CaptionPage] = Field(default_factory=list)
    language: Optional[str] = None
    error: Optional[str] = None
    videoUrl: str
    exportUrl: Optional[str] = None
    srtUrl: Optional[str] = None
    assUrl: Optional[str] = None
