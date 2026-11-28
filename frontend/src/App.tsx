import React from "react";
import { CaptionStudio } from "./components/CaptionStudio";

export const App: React.FC = () => {
  return (
    <main className="min-h-screen flex flex-col">
      <header className="border-b border-zinc-800/80 bg-[#0d0f14]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-5 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#FFE45E] text-black font-black flex items-center justify-center text-sm tracking-tighter shadow-[0_0_20px_rgba(255,228,94,0.25)]">
              CC
            </div>
            <div>
              <span className="font-['Space_Grotesk'] font-bold text-base tracking-tight text-white">
                ClipType Studio
              </span>
              <span className="ml-2 text-[11px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700/60">
                Local Whisper
              </span>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-4 text-xs text-zinc-400 font-mono">
            <span>Word-Level Sync</span>
            <span className="text-zinc-700">•</span>
            <span>9:16 &amp; 16:9</span>
            <span className="text-zinc-700">•</span>
            <span>Burned-In MP4</span>
          </div>
        </div>
      </header>

      <div className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5">
        <CaptionStudio />
      </div>
    </main>
  );
};
