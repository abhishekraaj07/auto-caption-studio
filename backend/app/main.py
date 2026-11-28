from __future__ import annotations

import json
import re
import shutil
import uuid
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, PlainTextResponse

from app.captions import generate_ass, generate_srt, generate_vtt, group_words_into_pages
from app.models import ExportRequest, JobInfo, TranscribeRequest
from app.renderer import burn_ass_subtitles, probe_video
from app.transcriber import transcribe_video

STORAGE_DIR = Path(__file__).resolve().parents[1] / "storage"
STORAGE_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_EXTENSIONS = {".mp4", ".mov", ".webm", ".mkv", ".m4v"}
JOB_ID_RE = re.compile(r"^[a-f0-9]{12}$")

app = FastAPI(title="Auto-Caption Studio API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _job_dir(job_id: str) -> Path:
    if not JOB_ID_RE.match(job_id):
        raise HTTPException(status_code=400, detail="Invalid job ID format.")
    d = STORAGE_DIR / job_id
    if not d.exists():
        raise HTTPException(status_code=404, detail="Job not found.")
    return d


def _load_job(job_id: str) -> JobInfo:
    d = _job_dir(job_id)
    meta_file = d / "job.json"
    if not meta_file.exists():
        raise HTTPException(status_code=404, detail="Job metadata not found.")
    return JobInfo.model_validate_json(meta_file.read_text(encoding="utf-8"))


def _save_job(job: JobInfo) -> None:
    d = STORAGE_DIR / job.jobId
    d.mkdir(parents=True, exist_ok=True)
    (d / "job.json").write_text(job.model_dump_json(indent=2), encoding="utf-8")


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/upload", response_model=JobInfo)
def upload_video(file: UploadFile = File(...)) -> JobInfo:
    orig_name = Path(file.filename or "video.mp4").name
    ext = Path(orig_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
        )

    job_id = uuid.uuid4().hex[:12]
    d = STORAGE_DIR / job_id
    d.mkdir(parents=True, exist_ok=True)

    input_path = d / f"input{ext}"
    with input_path.open("wb") as out:
        shutil.copyfileobj(file.file, out)

    try:
        meta = probe_video(input_path)
    except Exception as exc:
        shutil.rmtree(d, ignore_errors=True)
        raise HTTPException(status_code=400, detail=f"Invalid video file: {exc}") from exc

    job = JobInfo(
        jobId=job_id,
        filename=orig_name,
        status="uploaded",
        meta=meta,
        videoUrl=f"/api/video/{job_id}",
    )
    _save_job(job)
    return job


@app.get("/api/jobs/{job_id}", response_model=JobInfo)
def get_job(job_id: str) -> JobInfo:
    return _load_job(job_id)


@app.get("/api/video/{job_id}")
def stream_input_video(job_id: str) -> FileResponse:
    d = _job_dir(job_id)
    matches = list(d.glob("input.*"))
    if not matches:
        raise HTTPException(status_code=404, detail="Input video missing.")
    return FileResponse(matches[0], filename=matches[0].name)


@app.post("/api/transcribe/{job_id}", response_model=JobInfo)
def run_transcription(job_id: str, req: TranscribeRequest = TranscribeRequest()) -> JobInfo:
    d = _job_dir(job_id)
    job = _load_job(job_id)
    matches = list(d.glob("input.*"))
    if not matches:
        raise HTTPException(status_code=404, detail="Input video missing.")

    job.status = "transcribing"
    job.error = None
    _save_job(job)

    try:
        tokens, detected_lang = transcribe_video(
            matches[0],
            work_dir=d,
            model_size=req.modelSize,
            language=req.language,
            task=req.task,
        )
        pages = group_words_into_pages(tokens, max_words=req.wordsPerPage)
        job.pages = pages
        job.language = detected_lang
        job.status = "transcribed"
        _save_job(job)
        return job
    except Exception as exc:
        job.status = "error"
        job.error = str(exc)
        _save_job(job)
        raise HTTPException(status_code=500, detail=f"Transcription failed: {exc}") from exc


@app.post("/api/export/{job_id}", response_model=JobInfo)
def export_captioned_video(job_id: str, req: ExportRequest) -> JobInfo:
    d = _job_dir(job_id)
    job = _load_job(job_id)
    matches = list(d.glob("input.*"))
    if not matches:
        raise HTTPException(status_code=404, detail="Input video missing.")

    job.status = "exporting"
    job.pages = req.pages
    job.error = None
    _save_job(job)

    try:
        ass_content = generate_ass(
            req.pages,
            req.style,
            width=job.meta.width,
            height=job.meta.height,
        )
        srt_content = generate_srt(req.pages, uppercase=req.style.uppercase)
        vtt_content = generate_vtt(req.pages, uppercase=req.style.uppercase)

        (d / "captions.ass").write_text(ass_content, encoding="utf-8")
        (d / "captions.srt").write_text(srt_content, encoding="utf-8")
        (d / "captions.vtt").write_text(vtt_content, encoding="utf-8")

        output_mp4 = d / "output_captioned.mp4"
        burn_ass_subtitles(matches[0], "captions.ass", output_mp4, work_dir=d)

        job.status = "exported"
        job.exportUrl = f"/api/download/{job_id}/mp4"
        job.srtUrl = f"/api/download/{job_id}/srt"
        job.assUrl = f"/api/download/{job_id}/ass"
        _save_job(job)
        return job
    except Exception as exc:
        job.status = "error"
        job.error = str(exc)
        _save_job(job)
        raise HTTPException(status_code=500, detail=f"Export failed: {exc}") from exc


@app.get("/api/download/{job_id}/{fmt}")
def download_artifact(job_id: str, fmt: str):
    d = _job_dir(job_id)
    job = _load_job(job_id)
    stem = Path(job.filename).stem

    if fmt == "mp4":
        path = d / "output_captioned.mp4"
        if not path.exists():
            raise HTTPException(status_code=404, detail="Exported MP4 not ready.")
        return FileResponse(path, media_type="video/mp4", filename=f"{stem}_captioned.mp4")
    if fmt == "srt":
        path = d / "captions.srt"
        if not path.exists():
            raise HTTPException(status_code=404, detail="SRT not ready.")
        return PlainTextResponse(
            path.read_text(encoding="utf-8"),
            media_type="application/x-subrip",
            headers={"Content-Disposition": f'attachment; filename="{stem}.srt"'},
        )
    if fmt == "ass":
        path = d / "captions.ass"
        if not path.exists():
            raise HTTPException(status_code=404, detail="ASS not ready.")
        return PlainTextResponse(
            path.read_text(encoding="utf-8"),
            media_type="text/plain",
            headers={"Content-Disposition": f'attachment; filename="{stem}.ass"'},
        )
    raise HTTPException(status_code=400, detail="Unsupported format. Use mp4, srt, or ass.")
