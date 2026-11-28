export type PresetName = "hormozi" | "karaoke-pill" | "neon" | "minimal" | "bounce";

export interface WordToken {
  text: string;
  startMs: number;
  endMs: number;
}

export interface CaptionPage {
  id: string;
  startMs: number;
  endMs: number;
  words: WordToken[];
}

export interface CaptionStyle {
  preset: PresetName;
  fontFamily: string;
  fontSize: number;
  activeColor: string;
  baseColor: string;
  pillColor: string;
  strokeColor: string;
  strokeWidth: number;
  shadowDepth: number;
  uppercase: boolean;
  positionY: number;
  wordsPerPage: number;
}

export interface VideoMeta {
  width: number;
  height: number;
  durationMs: number;
  fps: number;
}

export interface JobInfo {
  jobId: string;
  filename: string;
  status: "uploaded" | "transcribing" | "transcribed" | "exporting" | "exported" | "error";
  meta: VideoMeta;
  pages: CaptionPage[];
  language?: string | null;
  error?: string | null;
  videoUrl: string;
  exportUrl?: string | null;
  srtUrl?: string | null;
  assUrl?: string | null;
}

export const PRESETS: Record<
  PresetName,
  {
    label: string;
    tagline: string;
    patch: Partial<CaptionStyle>;
  }
> = {
  hormozi: {
    label: "Hormozi Pop",
    tagline: "Bold yellow highlight + crisp stroke",
    patch: {
      preset: "hormozi",
      fontFamily: "Montserrat",
      fontSize: 66,
      activeColor: "#FFE45E",
      baseColor: "#FFFFFF",
      strokeColor: "#000000",
      strokeWidth: 5,
      shadowDepth: 4,
      uppercase: true,
    },
  },
  "karaoke-pill": {
    label: "Karaoke Pill",
    tagline: "Active word inside colored pill",
    patch: {
      preset: "karaoke-pill",
      fontFamily: "Montserrat",
      fontSize: 60,
      activeColor: "#FFFFFF",
      baseColor: "#E5E7EB",
      pillColor: "#6C5CE7",
      strokeColor: "#000000",
      strokeWidth: 3,
      shadowDepth: 2,
      uppercase: true,
    },
  },
  neon: {
    label: "Neon Cyber",
    tagline: "Electric cyan glow on dark frames",
    patch: {
      preset: "neon",
      fontFamily: "Montserrat",
      fontSize: 64,
      activeColor: "#00F5D4",
      baseColor: "#FFFFFF",
      strokeColor: "#090A0D",
      strokeWidth: 4,
      shadowDepth: 6,
      uppercase: true,
    },
  },
  bounce: {
    label: "Bounce Impact",
    tagline: "High-energy green scale pop",
    patch: {
      preset: "bounce",
      fontFamily: "Montserrat",
      fontSize: 68,
      activeColor: "#39FF14",
      baseColor: "#FFFFFF",
      strokeColor: "#000000",
      strokeWidth: 6,
      shadowDepth: 4,
      uppercase: true,
    },
  },
  minimal: {
    label: "Clean Minimal",
    tagline: "Subtle sentence case & soft shadow",
    patch: {
      preset: "minimal",
      fontFamily: "Inter",
      fontSize: 52,
      activeColor: "#FFE45E",
      baseColor: "#F9FAFB",
      strokeColor: "#000000",
      strokeWidth: 2,
      shadowDepth: 4,
      uppercase: false,
    },
  },
};

export const DEFAULT_STYLE: CaptionStyle = {
  preset: "hormozi",
  fontFamily: "Montserrat",
  fontSize: 66,
  activeColor: "#FFE45E",
  baseColor: "#FFFFFF",
  pillColor: "#6C5CE7",
  strokeColor: "#000000",
  strokeWidth: 5,
  shadowDepth: 4,
  uppercase: true,
  positionY: 68,
  wordsPerPage: 3,
};
