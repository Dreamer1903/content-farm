import type { Caption } from "@remotion/captions";
import type { Scene } from "../src/video/types";
import type { VideoScript } from "./script";
import type { Word } from "./tts";

/** A pause this long between words is treated as a sentence break for captions. */
const SENTENCE_PAUSE_MS = 250;

const norm = (s: string) => s.toLowerCase().replace(/ё/g, "е").replace(/[^\p{L}\p{N}]+/gu, "");

export function wordsToCaptions(words: Word[]): Caption[] {
  return words.map((w, i) => {
    const next = words[i + 1];
    const endsSentence = /[.!?…]$/.test(w.text) || (next !== undefined && next.startMs - w.endMs > SENTENCE_PAUSE_MS);
    return {
      text: (i === 0 ? "" : " ") + w.text,
      startMs: w.startMs,
      endMs: w.endMs,
      timestampMs: (w.startMs + w.endMs) / 2,
      confidence: 1,
      pageBreakAfter: endsSentence,
    };
  });
}

/**
 * Find where each scene starts in the spoken words by matching the scene's
 * first words. Falls back to a proportional split if matching fails.
 */
export function buildScenes(script: VideoScript, words: Word[], durationMs: number): Scene[] {
  const spoken = words.map((w) => norm(w.text));
  const sceneTokens = script.scenes.map((s) => s.narration.split(/\s+/).map(norm).filter(Boolean));
  const total = sceneTokens.reduce((a, t) => a + t.length, 0);

  const starts: number[] = [0];
  let cursor = 0;
  let cumulative = sceneTokens[0].length;
  for (let i = 1; i < sceneTokens.length; i++) {
    const expected = Math.round((cumulative / total) * spoken.length);
    const [a, b] = sceneTokens[i];
    let found = -1;
    for (let j = Math.max(cursor + 1, expected - 15); j < Math.min(spoken.length, expected + 15); j++) {
      if (spoken[j] === a && (b === undefined || spoken[j + 1] === b)) {
        found = j;
        break;
      }
    }
    const idx = found >= 0 ? found : Math.max(cursor + 1, expected);
    starts.push(Math.min(idx, spoken.length - 1));
    cursor = starts[i];
    cumulative += sceneTokens[i].length;
  }

  return script.scenes.map((s, i) => ({
    startMs: i === 0 ? 0 : words[starts[i]].startMs,
    endMs: i === script.scenes.length - 1 ? durationMs : words[starts[i + 1]].startMs,
    headline: s.headline,
    kicker: s.kicker,
  }));
}
