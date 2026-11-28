# ClipType Studio — CapCut-Style Auto-Caption Web App

Upload any video (`MP4`, `MOV`, `WebM`, `MKV`), automatically transcribe speech with **local `faster-whisper`** word-level timestamps, customize **CapCut-style animated captions**, edit words inline, and export a **burned-in H.264 MP4** (plus `.SRT` and `.ASS` subtitle files).

## Quick Start

Run the one-command launcher from PowerShell:

```powershell
cd d:\YT\auto-caption-studio
.\start.ps1
```

Then open **http://localhost:5173** in your browser.

### Manual Start

- **Backend (FastAPI on `:8000`)**:
  ```powershell
  cd d:\YT\auto-caption-studio\backend
  python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
  ```
- **Frontend (React + Vite on `:5173`)**:
  ```powershell
  cd d:\YT\auto-caption-studio\frontend
  npm run dev
  ```

## Features

- **100% Local & Private**: Uses `faster-whisper` (`tiny`, `base`, `small`) with `word_timestamps=True` and VAD filtering.
- **5 CapCut-Style Presets**: `Hormozi Pop`, `Karaoke Pill`, `Neon Cyber`, `Bounce Impact`, and `Clean Minimal`.
- **60fps Live Preview**: Synced HTML5 video player with `9:16` safe-area guides, active-word pop animations, and live typography/placement sliders.
- **Word-Level Transcript Editor**: Click any word to seek the video; double-click to fix spelling before burning.
- **Burned-In MP4 + Sidecar Export**: Generates ASS scripts with per-word `\t()` pop animations and burns them via FFmpeg (`libx264` + `yuv420p` + `aac`), plus `.SRT` and `.ASS` downloads.
