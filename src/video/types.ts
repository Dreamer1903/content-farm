import type { Caption } from "@remotion/captions";

export type Scene = {
  startMs: number;
  endMs: number;
  /** Short on-screen headline (a few words). */
  headline: string;
  /** Optional big accent: a number, amount or one key word. */
  kicker: string | null;
};

export type ShortVideoProps = {
  /** Path inside public/, e.g. "runs/2026-11-29-abc/voice.mp3". Empty = silent preview. */
  audioSrc: string;
  durationMs: number;
  captions: Caption[];
  scenes: Scene[];
  brand: string;
  sourceLabel: string;
};
