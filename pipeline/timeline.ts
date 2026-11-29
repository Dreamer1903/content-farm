import type { Caption } from "@remotion/captions";
import type { Scene } from "../src/video/types";
import type { VideoScript } from "./script";
import type { Word } from "./tts";

export function wordsToCaptions(words: Word[]): Caption[] {
  return words.map((w, i) => ({
    text: (i === 0 ? "" : " ") + w.text,
    startMs: w.startMs,
    endMs: w.endMs,
    timestampMs: (w.startMs + w.endMs) / 2,
    confidence: 1,
  }));
}

/**
 * Map each scene to a time range. TTS word tokens don't line up 1:1 with
 * whitespace-split narration (numbers, punctuation), so we split the spoken
 * words proportionally to each scene's share of the narration.
 */
export function buildScenes(script: VideoScript, words: Word[], durationMs: number): Scene[] {
  const counts = script.scenes.map((s) => s.narration.split(/\s+/).filter(Boolean).length);
  const total = counts.reduce((a, b) => a + b, 0);
  let cumulative = 0;
  return script.scenes.map((s, i) => {
    const startIdx = Math.min(words.length - 1, Math.round((cumulative / total) * words.length));
    cumulative += counts[i];
    const nextIdx = Math.round((cumulative / total) * words.length);
    const startMs = i === 0 ? 0 : words[startIdx].startMs;
    const endMs = i === script.scenes.length - 1 || nextIdx >= words.length ? durationMs : words[nextIdx].startMs;
    return { startMs, endMs, headline: s.headline, kicker: s.kicker };
  });
}
