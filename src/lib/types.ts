import { isValidCrop, type CropRect } from "./crop";

export const RECIPE_VERSION = 1;

export type VideoFormat = "mp4" | "webm" | "mkv" | "gif";
/** Sound only: the video's audio with the edit's trim, speed, volume and soundtrack. */
export type AudioFormat = "mp3" | "wav";
export type OutputFormat = VideoFormat | AudioFormat;
export const OUTPUT_FORMATS: readonly OutputFormat[] = ["mp4", "webm", "mkv", "gif", "mp3", "wav"];

export function isAudioFormat(format: string): format is AudioFormat {
  return format === "mp3" || format === "wav";
}

/**
 * Text overlay data structure for rendering custom text on videos.
 */
export interface TextOverlay {
  id: string;
  text: string;
  x: number; // Percentage (0-100) from left
  y: number; // Percentage (0-100) from top
  fontSize: number; // In pixels
  color: string; // Hex color
  fontWeight: "normal" | "bold" | "900";
  fontFamily?: string; // Font family name (e.g., "Arial", "Inter", "CustomFont")
  fontPath?: string; // Path/URL to custom font file for export
  /** When the text appears, in seconds of the source video. Absent: from the start. */
  start?: number;
  /** When the text disappears, in seconds of the source video. Absent: until the end. */
  end?: number;
  /** Draw a translucent box behind the text, for captions. */
  box?: boolean;
}

function isTextOverlay(value: unknown): boolean {
  if (!value || typeof value !== "object") {
    return false;
  }

  const overlay = value as Record<string, unknown>;

  return (
    typeof overlay.id === "string" &&
    typeof overlay.text === "string" &&
    typeof overlay.x === "number" &&
    Number.isFinite(overlay.x) &&
    typeof overlay.y === "number" &&
    Number.isFinite(overlay.y) &&
    typeof overlay.fontSize === "number" &&
    Number.isFinite(overlay.fontSize) &&
    typeof overlay.color === "string" &&
    (
      overlay.fontFamily === undefined ||
      typeof overlay.fontFamily === "string"
    ) &&
    (
      overlay.fontPath === undefined ||
      typeof overlay.fontPath === "string"
    )
  );
}

export interface EditRecipe {
  preset: string;
  customWidth: number;
  customHeight: number;
  framing: "fit" | "fill";
  trimStart: number;
  trimEnd: number | null;
  rotate: 0 | 90 | 180 | 270;
  keepAudio: boolean;
  normalizeAudio: boolean;
  speed: number;
  volume: number;
  quality: number;
  format: OutputFormat;
  stabilization: boolean;
  denoise: boolean;
  brightness: number;
  contrast: number;
  saturation: number;
  soundOnCompletion: boolean;
  sharpness: number;
  textOverlays: TextOverlay[];
  /** The part of the source kept (src/lib/crop.ts). Missing or null keeps the whole frame. */
  crop?: CropRect | null;
  version: number;
}

export type OverlayPosition =
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right";

export interface ImageOverlayOptions {
  file: File | null;
  position: OverlayPosition;
  size: number;
  opacity: number;
}

export interface BackgroundMusicOptions {
  file: File | null;
  musicVolume: number;
  originalAudioVolume: number;
  loopMusic: boolean;
  /** Use the track instead of the video's own sound, rather than mixing them. */
  replaceAudio?: boolean;
}

export interface ExportResult {
  blobUrl: string;
  blob: Blob;
  size: number;
  width: number;
  height: number;
  format: OutputFormat;
  exportDurationMs?: number;
  dispose(): void;
}

export type ExportStatus =
  | "idle"
  | "loading-engine"
  | "exporting"
  | "done"
  | "error";

/**
 * Phase 1 MVP: Multi-track timeline support
 * Supports video and image layers with positioning and opacity
 * Phase 1 limited to max 2 active video tracks due to FFmpeg.wasm constraints
 */
export interface TimelineTrack {
  id: string;
  type: "video" | "image";
  source: File | null;

  // Timing
  startTime: number; // seconds
  duration: number; // seconds (for image), or derived from video duration

  // Layering
  zIndex: number;
  visible: boolean;
  opacity: number; // 0-100

  // Transform
  position: {
    x: number; // pixels or -1 for auto-center
    y: number; // pixels or -1 for auto-center
  };
  scale: number; // 1.0 = 100%
  rotation: 0 | 90 | 180 | 270;
}

/**
 * Extended editor state for multi-track support
 * Incrementally introduced; maintains backward compatibility with single-track workflow
 */
export interface MultiTrackEditorState {
  timelineTracks: TimelineTrack[];
  activeTrackId: string | null;
  maxActiveTracks: number; // Phase 1: 2, future: unlimited
}

export const MAX_FILE_SIZE =
  2 * 1024 * 1024 * 1024;

export const WARNING_FILE_SIZE =
  500 * 1024 * 1024; // 500MB

export function isValidRecipe(value: unknown): value is EditRecipe {
  if (!value || typeof value !== "object") return false;
  const v = value as any;

  if (typeof v.version !== "number" || v.version !== RECIPE_VERSION) return false;
  if (typeof v.preset !== "string") return false;
  if (typeof v.customWidth !== "number" || !isFinite(v.customWidth)) return false;
  if (typeof v.customHeight !== "number" || !isFinite(v.customHeight)) return false;
  if (v.framing !== "fit" && v.framing !== "fill") return false;
  if (typeof v.trimStart !== "number" || !isFinite(v.trimStart)) return false;
  if (!(v.trimEnd === null || (typeof v.trimEnd === "number" && isFinite(v.trimEnd)))) return false;
  if (![0, 90, 180, 270].includes(v.rotate)) return false;
  if (typeof v.keepAudio !== "boolean") return false;
  if (typeof v.normalizeAudio !== "boolean") return false;
  if (typeof v.speed !== "number" || !isFinite(v.speed)) return false;
  if (typeof v.volume !== "number" || !isFinite(v.volume)) return false;
  if (typeof v.quality !== "number" || !isFinite(v.quality)) return false;
  if (!OUTPUT_FORMATS.includes(v.format)) return false;
  if (typeof v.stabilization !== "boolean") return false;
  if (typeof v.denoise !== "boolean") return false;
  if (typeof v.brightness !== "number" || !isFinite(v.brightness)) return false;
  if (typeof v.contrast !== "number" || !isFinite(v.contrast)) return false;
  if (typeof v.saturation !== "number" || !isFinite(v.saturation)) return false;
  if (typeof v.soundOnCompletion !== "boolean") return false;
  if (!Array.isArray(v.textOverlays)) return false;
  if (!isValidCrop(v.crop)) return false;

  for (const overlay of v.textOverlays) {
    if (!overlay || typeof overlay !== "object") return false;
    if (typeof overlay.id !== "string") return false;
    if (typeof overlay.text !== "string") return false;
    if (typeof overlay.x !== "number" || !isFinite(overlay.x) || overlay.x < 0 || overlay.x > 100) return false;
    if (typeof overlay.y !== "number" || !isFinite(overlay.y) || overlay.y < 0 || overlay.y > 100) return false;
    if (typeof overlay.fontSize !== "number" || !isFinite(overlay.fontSize) || overlay.fontSize < 12 || overlay.fontSize > 120) return false;
    if (typeof overlay.color !== "string") return false;
    if (!["normal", "bold", "900"].includes(overlay.fontWeight)) return false;
    if (overlay.start !== undefined && (typeof overlay.start !== "number" || !isFinite(overlay.start) || overlay.start < 0)) return false;
    if (overlay.end !== undefined && (typeof overlay.end !== "number" || !isFinite(overlay.end) || overlay.end <= (overlay.start ?? 0))) return false;
    if (overlay.box !== undefined && typeof overlay.box !== "boolean") return false;
  }

  if (!v.textOverlays.every(isTextOverlay)) return false;

  return true;
}
