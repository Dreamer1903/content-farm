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
  /** Background music inside public/, e.g. "music/upbeat/x.mp3". Empty = no music. */
  musicSrc: string;
  /** Music loudness under the voice, 0–1. */
  musicVolume: number;
  captions: Caption[];
  scenes: Scene[];
  brand: string;
  sourceLabel: string;
};
