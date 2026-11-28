import React, { useEffect, useMemo, useRef, useState } from "react";
import { Play, Pause, Eye, EyeOff, RotateCcw } from "lucide-react";
import type { CaptionPage, CaptionStyle, VideoMeta } from "./types";

interface VideoPreviewProps {
  videoUrl: string;
  meta: VideoMeta;
  pages: CaptionPage[];
  style: CaptionStyle;
  seekToMs: number | null;
  onTimeUpdateMs?: (ms: number) => void;
}

function formatClock(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const tenths = Math.floor((totalSec % 1) * 10);
  return `${mins}:${secs.toString().padStart(2, "0")}.${tenths}`;
}

export const VideoPreview: React.FC<VideoPreviewProps> = ({
  videoUrl,
  meta,
  pages,
  style,
  seekToMs,
  onTimeUpdateMs,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentMs, setCurrentMs] = useState(0);
  const [showSafeZone, setShowSafeZone] = useState(true);
  const [containerHeight, setContainerHeight] = useState(540);

  // Track preview container height so font size scales proportionally to 1920px reference
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.height > 0) {
          setContainerHeight(entry.contentRect.height);
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Seek when user clicks a word in the transcript editor
  useEffect(() => {
    if (seekToMs === null || !videoRef.current) return;
    videoRef.current.currentTime = seekToMs / 1000;
    setCurrentMs(seekToMs);
  }, [seekToMs]);

  // 60fps time sync loop while playing
  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      if (videoRef.current) {
        const ms = Math.round(videoRef.current.currentTime * 1000);
        setCurrentMs(ms);
        onTimeUpdateMs?.(ms);
      }
      if (isPlaying) {
        rafId = requestAnimationFrame(tick);
      }
    };
    if (isPlaying) {
      rafId = requestAnimationFrame(tick);
    }
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, onTimeUpdateMs]);

  const activePage = useMemo(() => {
    return pages.find((p) => currentMs >= p.startMs && currentMs <= p.endMs + 80) ?? null;
  }, [pages, currentMs]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
    } else {
      v.pause();
    }
  };

  const handleScrub = (e: React.ChangeEvent<HTMLInputElement>) => {
    const ms = Number(e.target.value);
    if (videoRef.current) {
      videoRef.current.currentTime = ms / 1000;
    }
    setCurrentMs(ms);
    onTimeUpdateMs?.(ms);
  };

  const isPortrait = meta.height >= meta.width;
  const scaledFontPx = Math.max(15, Math.round(style.fontSize * (containerHeight / 1920) * 1.45));
  const strokePx = Math.max(0, Math.round(style.strokeWidth * (containerHeight / 1920) * 1.2));

  return (
    <div className="flex flex-col gap-3">
      {/* Stage */}
      <div className="relative bg-[#050608] border border-zinc-800/90 rounded-2xl p-3 flex items-center justify-center min-h-[420px] max-h-[640px] overflow-hidden">
        <div
          ref={containerRef}
          onClick={togglePlay}
          style={{
            aspectRatio: `${meta.width} / ${meta.height}`,
          }}
          className={`relative cursor-pointer select-none overflow-hidden rounded-xl bg-black shadow-2xl ${
            isPortrait ? "h-[540px] max-h-[70vh] w-auto" : "w-full max-w-[680px] h-auto"
          }`}
        >
          <video
            ref={videoRef}
            src={videoUrl}
            playsInline
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
            onTimeUpdate={() => {
              if (videoRef.current && !isPlaying) {
                const ms = Math.round(videoRef.current.currentTime * 1000);
                setCurrentMs(ms);
                onTimeUpdateMs?.(ms);
              }
            }}
            className="w-full h-full object-contain"
          />

          {/* 9:16 Safe-area guide overlay */}
          {showSafeZone && isPortrait && (
            <div className="pointer-events-none absolute inset-0 border-x-[10%] border-b-[15%] border-t-[8%] border-dashed border-white/10">
              <span className="absolute bottom-1 right-2 text-[9px] font-mono uppercase tracking-wider text-white/30">
                Safe Area
              </span>
            </div>
          )}

          {/* CapCut-style live animated caption overlay */}
          {activePage && (
            <div
              style={{ top: `${style.positionY}%` }}
              className="pointer-events-none absolute left-[8%] right-[8%] -translate-y-1/2 flex flex-wrap items-center justify-center gap-x-[0.3em] gap-y-1 text-center"
            >
              {activePage.words.map((w, idx) => {
                const isWordActive = currentMs >= w.startMs && currentMs <= w.endMs + 40;
                const hasAppeared = currentMs >= w.startMs;
                const label = style.uppercase ? w.text.toUpperCase() : w.text;

                const isPill = style.preset === "karaoke-pill";
                const isNeon = style.preset === "neon";
                const animClass =
                  hasAppeared && isWordActive
                    ? style.preset === "bounce"
                      ? "animate-capcut-bounce"
                      : "animate-capcut-pop"
                    : "";

                return (
                  <span
                    key={`${activePage.id}-${idx}-${isWordActive ? "on" : "off"}`}
                    style={{
                      fontFamily: style.fontFamily,
                      fontSize: `${scaledFontPx}px`,
                      lineHeight: 1.12,
                      fontWeight: 900,
                      color: isWordActive ? style.activeColor : style.baseColor,
                      backgroundColor: isPill && isWordActive ? style.pillColor : "transparent",
                      padding: isPill ? "0.08em 0.28em" : "0",
                      borderRadius: isPill ? "0.22em" : "0",
                      WebkitTextStroke: strokePx > 0 ? `${strokePx}px ${style.strokeColor}` : undefined,
                      paintOrder: "stroke fill",
                      textShadow: isNeon
                        ? `0 0 14px ${isWordActive ? style.activeColor : "rgba(255,255,255,0.45)"}, 0 ${style.shadowDepth}px 8px rgba(0,0,0,0.9)`
                        : `0 ${style.shadowDepth}px ${style.shadowDepth * 2}px rgba(0,0,0,0.85)`,
                      opacity: hasAppeared ? 1 : 0.72,
                    }}
                    className={`inline-block transition-colors duration-75 ${animClass}`}
                  >
                    {label}
                  </span>
                );
              })}
            </div>
          )}

          {/* Subtle Play indicator when paused */}
          {!isPlaying && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/15">
              <div className="w-12 h-12 rounded-full bg-black/65 border border-white/20 backdrop-blur-sm flex items-center justify-center text-white">
                <Play className="w-5 h-5 fill-white ml-0.5" />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Transport controls */}
      <div className="bg-[#11131a] border border-zinc-800/80 rounded-xl px-3.5 py-2.5 flex items-center gap-3">
        <button
          type="button"
          onClick={togglePlay}
          className="w-8 h-8 rounded-lg bg-[#FFE45E] hover:bg-[#ffd93b] text-black flex items-center justify-center transition cursor-pointer shrink-0"
          title={isPlaying ? "Pause" : "Play"}
        >
          {isPlaying ? <Pause className="w-4 h-4 fill-black" /> : <Play className="w-4 h-4 fill-black ml-0.5" />}
        </button>

        <button
          type="button"
          onClick={() => {
            if (videoRef.current) videoRef.current.currentTime = 0;
            setCurrentMs(0);
          }}
          className="w-8 h-8 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center transition cursor-pointer shrink-0"
          title="Restart"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        <span className="text-xs font-mono text-zinc-400 w-24 shrink-0">
          {formatClock(currentMs)} / {formatClock(meta.durationMs)}
        </span>

        <input
          type="range"
          min={0}
          max={Math.max(meta.durationMs, 100)}
          value={Math.min(currentMs, Math.max(meta.durationMs, 100))}
          onChange={handleScrub}
          className="flex-1 accent-[#FFE45E] cursor-pointer h-1.5 bg-zinc-800 rounded-lg"
        />

        {isPortrait && (
          <button
            type="button"
            onClick={() => setShowSafeZone((v) => !v)}
            className="text-xs font-mono px-2.5 py-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 flex items-center gap-1.5 transition cursor-pointer shrink-0"
            title="Toggle 9:16 Safe Area Guide"
          >
            {showSafeZone ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">Safe</span>
          </button>
        )}
      </div>
    </div>
  );
};
