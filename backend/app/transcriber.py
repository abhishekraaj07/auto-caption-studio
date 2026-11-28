from __future__ import annotations

import subprocess
from pathlib import Path
from typing import Optional

from faster_whisper import WhisperModel
from app.models import WordToken

_MODEL_CACHE: dict[str, WhisperModel] = {}


def _get_model(model_size: str) -> WhisperModel:
    if model_size not in _MODEL_CACHE:
        _MODEL_CACHE[model_size] = WhisperModel(model_size, device="cpu", compute_type="int8")
    return _MODEL_CACHE[model_size]


def extract_audio_wav(video_path: Path, wav_path: Path) -> None:
    """Extract 16kHz mono WAV audio from a video file using FFmpeg."""
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(video_path),
        "-vn",
        "-acodec",
        "pcm_s16le",
        "-ar",
        "16000",
        "-ac",
        "1",
        str(wav_path),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg audio extraction failed: {proc.stderr[-500:]}")


def transcribe_video(
    video_path: Path,
    work_dir: Path,
    model_size: str = "base",
    language: Optional[str] = None,
    task: str = "transcribe",
) -> tuple[list[WordToken], str]:
    """Transcribe video audio into word-level tokens using faster-whisper."""
    wav_path = work_dir / "audio_16k.wav"
    extract_audio_wav(video_path, wav_path)

    model = _get_model(model_size)

    # Force Devanagari script when transcribing Hindi so Whisper does not drift into Urdu script.
    initial_prompt = None
    if task == "transcribe" and language == "hi":
        initial_prompt = "यह हिंदी भाषा में है। केवल स्पष्ट देवनागरी लिपि में लिखें।"

    segments, info = model.transcribe(
        str(wav_path),
        language=language or None,
        task=task,
        initial_prompt=initial_prompt,
        word_timestamps=True,
        vad_filter=True,
    )

    tokens: list[WordToken] = []
    for seg in segments:
        if seg.words:
            for w in seg.words:
                text = (w.word or "").strip()
                if not text:
                    continue
                start_ms = max(0, int(round(w.start * 1000)))
                end_ms = max(start_ms + 40, int(round(w.end * 1000)))
                tokens.append(WordToken(text=text, startMs=start_ms, endMs=end_ms))
        else:
            text = (seg.text or "").strip()
            if text:
                start_ms = max(0, int(round(seg.start * 1000)))
                end_ms = max(start_ms + 100, int(round(seg.end * 1000)))
                tokens.append(WordToken(text=text, startMs=start_ms, endMs=end_ms))

    detected_lang = getattr(info, "language", None) or (language or "en")
    return tokens, detected_lang
