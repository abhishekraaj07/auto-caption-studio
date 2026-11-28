import React from "react";
import { Sparkles, SlidersHorizontal } from "lucide-react";
import { PRESETS, type CaptionStyle, type PresetName } from "./types";

interface StylePanelProps {
  style: CaptionStyle;
  onChange: (next: CaptionStyle) => void;
  onWordsPerPageChange?: (count: number) => void;
}

export const StylePanel: React.FC<StylePanelProps> = ({
  style,
  onChange,
  onWordsPerPageChange,
}) => {
  const applyPreset = (name: PresetName) => {
    const preset = PRESETS[name];
    onChange({
      ...style,
      ...preset.patch,
    });
  };

  return (
    <div className="bg-[#11131a] border border-zinc-800/80 rounded-2xl p-4 flex flex-col gap-5">
      {/* Presets */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-[#FFE45E]" />
          <h2 className="text-sm font-semibold text-white tracking-tight">CapCut Style Presets</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
          {(Object.keys(PRESETS) as PresetName[]).map((key) => {
            const p = PRESETS[key];
            const active = style.preset === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => applyPreset(key)}
                className={`text-left p-2.5 rounded-xl border transition cursor-pointer ${
                  active
                    ? "border-[#FFE45E] bg-[#FFE45E]/10 shadow-[0_0_16px_rgba(255,228,94,0.12)]"
                    : "border-zinc-800 bg-[#171a23] hover:border-zinc-700"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white">{p.label}</span>
                  <span
                    className="w-3 h-3 rounded-full shrink-0 border border-white/20"
                    style={{ backgroundColor: p.patch.activeColor || "#FFE45E" }}
                  />
                </div>
                <p className="text-[11px] text-zinc-400 mt-1 leading-snug">{p.tagline}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="h-px bg-zinc-800/80" />

      {/* Fine Tuning */}
      <div className="flex flex-col gap-3.5">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-zinc-400" />
          <h3 className="text-sm font-semibold text-white tracking-tight">Typography &amp; Placement</h3>
        </div>

        {/* Font Size */}
        <label className="flex flex-col gap-1.5">
          <div className="flex justify-between text-xs">
            <span className="text-zinc-400">Font Size</span>
            <span className="font-mono text-zinc-200">{style.fontSize}px</span>
          </div>
          <input
            type="range"
            min={32}
            max={108}
            value={style.fontSize}
            onChange={(e) => onChange({ ...style, fontSize: Number(e.target.value) })}
            className="accent-[#FFE45E] cursor-pointer"
          />
        </label>

        {/* Vertical Position */}
        <label className="flex flex-col gap-1.5">
          <div className="flex justify-between text-xs">
            <span className="text-zinc-400">Vertical Position</span>
            <span className="font-mono text-zinc-200">{style.positionY}%</span>
          </div>
          <input
            type="range"
            min={15}
            max={85}
            value={style.positionY}
            onChange={(e) => onChange({ ...style, positionY: Number(e.target.value) })}
            className="accent-[#FFE45E] cursor-pointer"
          />
        </label>

        {/* Stroke Width */}
        <label className="flex flex-col gap-1.5">
          <div className="flex justify-between text-xs">
            <span className="text-zinc-400">Outline Stroke</span>
            <span className="font-mono text-zinc-200">{style.strokeWidth}px</span>
          </div>
          <input
            type="range"
            min={0}
            max={12}
            value={style.strokeWidth}
            onChange={(e) => onChange({ ...style, strokeWidth: Number(e.target.value) })}
            className="accent-[#FFE45E] cursor-pointer"
          />
        </label>

        {/* Words per Page */}
        <label className="flex flex-col gap-1.5">
          <div className="flex justify-between text-xs">
            <span className="text-zinc-400">Words per Page</span>
            <span className="font-mono text-zinc-200">{style.wordsPerPage}</span>
          </div>
          <input
            type="range"
            min={1}
            max={5}
            value={style.wordsPerPage}
            onChange={(e) => {
              const val = Number(e.target.value);
              onChange({ ...style, wordsPerPage: val });
              onWordsPerPageChange?.(val);
            }}
            className="accent-[#FFE45E] cursor-pointer"
          />
        </label>

        {/* Colors + Uppercase */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <label className="flex items-center justify-between bg-[#171a23] border border-zinc-800 rounded-xl px-3 py-2 text-xs">
            <span className="text-zinc-300">Active Word</span>
            <input
              type="color"
              value={style.activeColor}
              onChange={(e) => onChange({ ...style, activeColor: e.target.value })}
              className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
            />
          </label>

          <label className="flex items-center justify-between bg-[#171a23] border border-zinc-800 rounded-xl px-3 py-2 text-xs">
            <span className="text-zinc-300">Base Text</span>
            <input
              type="color"
              value={style.baseColor}
              onChange={(e) => onChange({ ...style, baseColor: e.target.value })}
              className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
            />
          </label>
        </div>

        <label className="flex items-center justify-between bg-[#171a23] border border-zinc-800 rounded-xl px-3 py-2.5 text-xs cursor-pointer">
          <span className="text-zinc-200 font-medium">ALL CAPS (CapCut Bold)</span>
          <input
            type="checkbox"
            checked={style.uppercase}
            onChange={(e) => onChange({ ...style, uppercase: e.target.checked })}
            className="w-4 h-4 accent-[#FFE45E] cursor-pointer"
          />
        </label>
      </div>
    </div>
  );
};
