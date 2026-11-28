import React, { useRef, useState } from "react";
import {
  Upload,
  Wand2,
  Download,
  FileText,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Film,
} from "lucide-react";
import { VideoPreview } from "./VideoPreview";
import { StylePanel } from "./StylePanel";
import { TranscriptEditor } from "./TranscriptEditor";
import { DEFAULT_STYLE, type CaptionPage, type CaptionStyle, type JobInfo } from "./types";

function regroupPages(pages: CaptionPage[], wordsPerPage: number): CaptionPage[] {
  const allWords = pages.flatMap((p) => p.words);
  if (allWords.length === 0) return [];
  const next: CaptionPage[] = [];
  let bucket = [];
  for (const w of allWords) {
    if (bucket.length > 0) {
      const gap = w.startMs - bucket[bucket.length - 1].endMs;
      const endsSentence = /[.!?]$/.test(bucket[bucket.length - 1].text);
      if (bucket.length >= wordsPerPage || gap > 550 || endsSentence) {
        next.push({
          id: `page-${next.length + 1}`,
          startMs: bucket[0].startMs,
          endMs: bucket[bucket.length - 1].endMs,
          words: bucket,
        });
        bucket = [];
      }
    }
    bucket.push(w);
  }
  if (bucket.length > 0) {
    next.push({
      id: `page-${next.length + 1}`,
      startMs: bucket[0].startMs,
      endMs: bucket[bucket.length - 1].endMs,
      words: bucket,
    });
  }
  return next;
}

export const CaptionStudio: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [job, setJob] = useState<JobInfo | null>(null);
  const [pages, setPages] = useState<CaptionPage[]>([]);
  const [style, setStyle] = useState<CaptionStyle>(DEFAULT_STYLE);
  const [modelSize, setModelSize] = useState<"tiny" | "base" | "small">("base");
  const [language, setLanguage] = useState<string>("en");
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [seekToMs, setSeekToMs] = useState<number | null>(null);
  const [currentMs, setCurrentMs] = useState(0);

  const buildTranscribePayload = () => {
    const isTranslate = language === "translate-en";
    return {
      modelSize,
      language: language === "auto" || isTranslate ? (isTranslate ? "hi" : null) : language,
      task: isTranslate ? "translate" : "transcribe",
      wordsPerPage: style.wordsPerPage,
    };
  };

  const handleUpload = async (file: File) => {
    setError(null);
    setBusyMessage(`Uploading ${file.name}...`);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      if (!uploadRes.ok) {
        const err = await uploadRes.json().catch(() => ({}));
        throw new Error(err.detail || "Upload failed");
      }
      const uploadedJob: JobInfo = await uploadRes.json();
      setJob(uploadedJob);
      setPages([]);

      // Automatically trigger faster-whisper transcription
      setBusyMessage(`Transcribing with Whisper (${modelSize})...`);
      const transRes = await fetch(`/api/transcribe/${uploadedJob.jobId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildTranscribePayload()),
      });
      if (!transRes.ok) {
        const err = await transRes.json().catch(() => ({}));
        throw new Error(err.detail || "Transcription failed");
      }
      const transcribedJob: JobInfo = await transRes.json();
      setJob(transcribedJob);
      setPages(transcribedJob.pages);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusyMessage(null);
    }
  };

  const handleRetranscribe = async () => {
    if (!job) return;
    setError(null);
    setBusyMessage(`Re-transcribing with Whisper (${modelSize})...`);
    try {
      const res = await fetch(`/api/transcribe/${job.jobId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildTranscribePayload()),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Transcription failed");
      }
      const updated: JobInfo = await res.json();
      setJob(updated);
      setPages(updated.pages);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Transcription failed");
    } finally {
      setBusyMessage(null);
    }
  };

  const handleExport = async () => {
    if (!job || pages.length === 0) return;
    setError(null);
    setBusyMessage("Burning CapCut captions into MP4 with FFmpeg...");
    try {
      const res = await fetch(`/api/export/${job.jobId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pages, style }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Export failed");
      }
      const exportedJob: JobInfo = await res.json();
      setJob(exportedJob);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Export failed");
    } finally {
      setBusyMessage(null);
    }
  };

  // Empty state: Dropzone
  if (!job) {
    return (
      <div className="max-w-3xl mx-auto py-10">
        <div className="text-center mb-8">
          <h1 className="font-['Space_Grotesk'] text-3xl sm:text-4xl font-bold tracking-tight text-white">
            CapCut-Style Auto Captions,{" "}
            <span className="text-[#FFE45E]">100% Local</span>
          </h1>
          <p className="text-zinc-400 text-sm sm:text-base mt-2.5 max-w-xl mx-auto">
            Upload any short or long video. Local Whisper generates word-level timestamps,
            syncs pop-in animations, and burns crisp MP4 subtitles in seconds.
          </p>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const f = e.dataTransfer.files?.[0];
            if (f) handleUpload(f);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`relative rounded-3xl border-2 border-dashed p-12 text-center cursor-pointer transition ${
            isDragging
              ? "border-[#FFE45E] bg-[#FFE45E]/10"
              : "border-zinc-800 bg-[#11131a] hover:border-zinc-600"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="video/mp4,video/quicktime,video/webm,video/x-matroska,.mp4,.mov,.webm,.mkv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleUpload(f);
            }}
          />

          {busyMessage ? (
            <div className="flex flex-col items-center gap-3 py-4">
              <Loader2 className="w-10 h-10 text-[#FFE45E] animate-spin" />
              <p className="text-sm font-medium text-white">{busyMessage}</p>
              <p className="text-xs text-zinc-500">First run may download the Whisper model weights once.</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-[#1a1d27] border border-zinc-700/70 flex items-center justify-center text-[#FFE45E]">
                <Upload className="w-6 h-6" />
              </div>
              <div>
                <p className="text-base font-semibold text-white">
                  Drop your video here, or <span className="text-[#FFE45E] underline">browse</span>
                </p>
                <p className="text-xs text-zinc-500 mt-1">MP4, MOV, WebM, MKV • 9:16, 16:9, or 1:1</p>
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-xs text-zinc-400">
          <span>Whisper Model:</span>
          {(["tiny", "base", "small"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModelSize(m)}
              className={`px-3 py-1 rounded-lg font-mono border transition cursor-pointer ${
                modelSize === m
                  ? "border-[#FFE45E] bg-[#FFE45E]/15 text-[#FFE45E]"
                  : "border-zinc-800 bg-[#11131a] text-zinc-400 hover:border-zinc-700"
              }`}
            >
              {m}
            </button>
          ))}

          <span className="text-zinc-700">|</span>
          <span>Language:</span>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="bg-[#11131a] border border-zinc-800 rounded-lg px-2.5 py-1 font-mono text-zinc-200 focus:outline-none focus:border-[#FFE45E]"
          >
            <option value="en">English (en)</option>
            <option value="hi">Hindi (Devanagari)</option>
            <option value="translate-en">Hindi → English</option>
            <option value="auto">Auto Detect</option>
            <option value="ur">Urdu (ur)</option>
            <option value="es">Spanish (es)</option>
            <option value="fr">French (fr)</option>
          </select>
        </div>

        {error && (
          <div className="mt-5 rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-xs text-red-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>
    );
  }

  // Studio Workspace
  return (
    <div className="flex flex-col gap-4">
      {/* Top Action Bar */}
      <div className="bg-[#11131a] border border-zinc-800/80 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Film className="w-4 h-4 text-[#FFE45E]" />
          <div>
            <p className="text-sm font-semibold text-white truncate max-w-[220px] sm:max-w-xs">
              {job.filename}
            </p>
            <p className="text-[11px] font-mono text-zinc-400">
              {job.meta.width}×{job.meta.height} • {job.meta.fps}fps
              {job.language ? ` • Lang: ${job.language.toUpperCase()}` : ""}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            disabled={Boolean(busyMessage)}
            className="bg-[#171a23] border border-zinc-700 rounded-xl px-2.5 py-2 text-xs font-mono text-zinc-200 focus:outline-none"
          >
            <option value="en">Lang: EN</option>
            <option value="hi">Lang: HI (देवनागरी)</option>
            <option value="translate-en">Lang: HI → EN</option>
            <option value="auto">Lang: Auto</option>
            <option value="ur">Lang: UR</option>
            <option value="es">Lang: ES</option>
            <option value="fr">Lang: FR</option>
          </select>

          <select
            value={modelSize}
            onChange={(e) => setModelSize(e.target.value as "tiny" | "base" | "small")}
            disabled={Boolean(busyMessage)}
            className="bg-[#171a23] border border-zinc-700 rounded-xl px-2.5 py-2 text-xs font-mono text-zinc-200 focus:outline-none"
          >
            <option value="tiny">Whisper: tiny</option>
            <option value="base">Whisper: base</option>
            <option value="small">Whisper: small</option>
          </select>

          <button
            type="button"
            disabled={Boolean(busyMessage)}
            onClick={handleRetranscribe}
            className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-xs font-medium text-zinc-200 flex items-center gap-1.5 transition cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5" />
            Re-Transcribe
          </button>

          <button
            type="button"
            disabled={Boolean(busyMessage) || pages.length === 0}
            onClick={handleExport}
            className="px-4 py-2 rounded-xl bg-[#FFE45E] hover:bg-[#ffd93b] disabled:opacity-50 text-xs font-bold text-black flex items-center gap-1.5 transition cursor-pointer shadow-[0_0_20px_rgba(255,228,94,0.2)]"
          >
            {busyMessage ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            Export Burned-In MP4
          </button>

          <button
            type="button"
            onClick={() => {
              setJob(null);
              setPages([]);
              setError(null);
            }}
            className="px-3 py-2 rounded-xl border border-zinc-800 hover:border-zinc-600 text-xs text-zinc-400 hover:text-white transition cursor-pointer"
          >
            New Video
          </button>
        </div>
      </div>

      {/* Status / Error Banners */}
      {busyMessage && (
        <div className="rounded-xl bg-[#FFE45E]/10 border border-[#FFE45E]/30 px-4 py-2.5 text-xs text-[#FFE45E] flex items-center gap-2 font-medium">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span>{busyMessage}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-2.5 text-xs text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {job.status === "exported" && job.exportUrl && (
        <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-emerald-300 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Your CapCut-style captioned MP4 is ready!</span>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={job.exportUrl}
              download
              className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold flex items-center gap-1.5 transition"
            >
              <Download className="w-3.5 h-3.5" />
              Download MP4
            </a>
            {job.srtUrl && (
              <a
                href={job.srtUrl}
                download
                className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-mono flex items-center gap-1.5 transition"
              >
                <FileText className="w-3.5 h-3.5" />
                .SRT
              </a>
            )}
            {job.assUrl && (
              <a
                href={job.assUrl}
                download
                className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-mono flex items-center gap-1.5 transition"
              >
                <FileText className="w-3.5 h-3.5" />
                .ASS
              </a>
            )}
          </div>
        </div>
      )}

      {/* Main 3-Column Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-4 order-2 lg:order-1">
          <StylePanel
            style={style}
            onChange={setStyle}
            onWordsPerPageChange={(count) => {
              setPages((prev) => regroupPages(prev, count));
            }}
          />
        </div>

        <div className="lg:col-span-4 order-1 lg:order-2">
          <VideoPreview
            videoUrl={job.videoUrl}
            meta={job.meta}
            pages={pages}
            style={style}
            seekToMs={seekToMs}
            onTimeUpdateMs={setCurrentMs}
          />
        </div>

        <div className="lg:col-span-4 order-3">
          <TranscriptEditor
            pages={pages}
            currentMs={currentMs}
            onSeek={(ms) => setSeekToMs(ms)}
            onUpdatePages={setPages}
          />
        </div>
      </div>
    </div>
  );
};

export default CaptionStudio;
