from __future__ import annotations

import json
import subprocess
from pathlib import Path

from app.models import VideoMeta


def _parse_fps(rate_str: str) -> float:
    if "/" in rate_str:
        num, den = rate_str.split("/", 1)
        try:
            d = float(den)
            return round(float(num) / d, 2) if d > 0 else 30.0
        except ValueError:
            return 30.0
    try:
        return round(float(rate_str), 2)
    except ValueError:
        return 30.0


def probe_video(video_path: Path) -> VideoMeta:
    """Probe video dimensions, duration, and FPS using ffprobe."""
    cmd = [
        "ffprobe",
        "-v",
        "quiet",
        "-print_format",
        "json",
        "-show_streams",
        "-show_format",
        str(video_path),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"ffprobe failed: {proc.stderr[-300:]}")

    data = json.loads(proc.stdout or "{}")
    video_stream = next(
        (s for s in data.get("streams", []) if s.get("codec_type") == "video"),
        None,
    )
    if not video_stream:
        raise RuntimeError("No video stream found in uploaded file.")

    width = int(video_stream.get("width", 1080))
    height = int(video_stream.get("height", 1920))
    fps = _parse_fps(video_stream.get("r_frame_rate", "30/1"))

    duration_sec = float(
        video_stream.get("duration") or data.get("format", {}).get("duration") or 0
    )
    duration_ms = max(0, int(round(duration_sec * 1000)))

    return VideoMeta(width=width, height=height, durationMs=duration_ms, fps=fps)


def burn_ass_subtitles(video_path: Path, ass_filename: str, output_path: Path, work_dir: Path) -> None:
    """Burn an ASS subtitle file into an H.264 MP4 using FFmpeg."""
    # Running inside work_dir with a relative ass_filename avoids Windows drive-letter colon escaping issues.
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(video_path),
        "-vf",
        f"ass={ass_filename}",
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-crf",
        "19",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-movflags",
        "+faststart",
        str(output_path),
    ]
    proc = subprocess.run(cmd, cwd=str(work_dir), capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg burn-in failed: {proc.stderr[-600:]}")
