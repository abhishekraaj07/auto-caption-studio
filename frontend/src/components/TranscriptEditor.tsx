import React, { useState } from "react";
import { Type, Pencil, Check } from "lucide-react";
import type { CaptionPage } from "./types";

interface TranscriptEditorProps {
  pages: CaptionPage[];
  currentMs: number;
  onSeek: (ms: number) => void;
  onUpdatePages: (pages: CaptionPage[]) => void;
}

function formatMs(ms: number): string {
  const s = (ms / 1000).toFixed(2);
  return `${s}s`;
}

export const TranscriptEditor: React.FC<TranscriptEditorProps> = ({
  pages,
  currentMs,
  onSeek,
  onUpdatePages,
}) => {
  const [editingWordKey, setEditingWordKey] = useState<string | null>(null);
  const [draftText, setDraftText] = useState("");

  const startEdit = (pageId: string, wordIdx: number, currentText: string) => {
    setEditingWordKey(`${pageId}:${wordIdx}`);
    setDraftText(currentText);
  };

  const commitEdit = (pageId: string, wordIdx: number) => {
    const trimmed = draftText.trim();
    if (trimmed) {
      const next = pages.map((p) => {
        if (p.id !== pageId) return p;
        const nextWords = p.words.map((w, idx) =>
          idx === wordIdx ? { ...w, text: trimmed } : w
        );
        return { ...p, words: nextWords };
      });
      onUpdatePages(next);
    }
    setEditingWordKey(null);
  };

  return (
    <div className="bg-[#11131a] border border-zinc-800/80 rounded-2xl p-4 flex flex-col gap-3 max-h-[540px]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Type className="w-4 h-4 text-[#FFE45E]" />
          <h2 className="text-sm font-semibold text-white tracking-tight">
            Word-Level Transcript ({pages.length} pages)
          </h2>
        </div>
        <span className="text-[11px] font-mono text-zinc-500">Click to seek • Double-click to edit</span>
      </div>

      {pages.length === 0 ? (
        <div className="py-12 text-center text-xs text-zinc-500">
          Upload a video and run Auto-Caption to edit word-by-word timestamps here.
        </div>
      ) : (
        <div className="overflow-y-auto pr-1 flex flex-col gap-2">
          {pages.map((page) => {
            const isPageActive = currentMs >= page.startMs && currentMs <= page.endMs + 80;
            return (
              <div
                key={page.id}
                className={`rounded-xl border px-3 py-2.5 transition ${
                  isPageActive
                    ? "border-[#FFE45E]/70 bg-[#FFE45E]/5"
                    : "border-zinc-800/90 bg-[#171a23]/70 hover:border-zinc-700"
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <button
                    type="button"
                    onClick={() => onSeek(page.startMs)}
                    className="text-[11px] font-mono text-zinc-400 hover:text-[#FFE45E] transition cursor-pointer"
                  >
                    {formatMs(page.startMs)} → {formatMs(page.endMs)}
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {page.words.map((word, wIdx) => {
                    const key = `${page.id}:${wIdx}`;
                    const isWordActive = currentMs >= word.startMs && currentMs <= word.endMs + 40;
                    const isEditing = editingWordKey === key;

                    if (isEditing) {
                      return (
                        <div key={key} className="inline-flex items-center gap-1">
                          <input
                            autoFocus
                            value={draftText}
                            onChange={(e) => setDraftText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") commitEdit(page.id, wIdx);
                              if (e.key === "Escape") setEditingWordKey(null);
                            }}
                            onBlur={() => commitEdit(page.id, wIdx)}
                            className="w-24 px-2 py-0.5 text-xs rounded bg-black border border-[#FFE45E] text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => commitEdit(page.id, wIdx)}
                            className="p-1 rounded bg-[#FFE45E] text-black cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    }

                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => onSeek(word.startMs)}
                        onDoubleClick={() => startEdit(page.id, wIdx, word.text)}
                        className={`group inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                          isWordActive
                            ? "bg-[#FFE45E] text-black font-bold"
                            : "bg-zinc-800/90 text-zinc-200 hover:bg-zinc-700"
                        }`}
                        title="Click to jump • Double-click to edit"
                      >
                        <span>{word.text}</span>
                        <Pencil
                          onClick={(e) => {
                            e.stopPropagation();
                            startEdit(page.id, wIdx, word.text);
                          }}
                          className="w-2.5 h-2.5 opacity-0 group-hover:opacity-60 transition"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
