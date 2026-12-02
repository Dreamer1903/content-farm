import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { config } from "./config";

const run = promisify(execFile);

export type Word = { text: string; startMs: number; endMs: number };
export type Speech = { audioPath: string; words: Word[]; durationMs: number };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * The free Edge voice service sometimes drops a connection. Retry with a pause,
 * then fall back to a second voice before giving up.
 */
async function edgeTts(text: string, outDir: string): Promise<Speech> {
  const textFile = path.join(outDir, "narration.txt");
  const audioPath = path.join(outDir, "voice.mp3");
  const wordsFile = path.join(outDir, "words.json");
  fs.writeFileSync(textFile, text);

  const voices = [...new Set([config.tts.edgeVoice, config.tts.edgeFallbackVoice].filter(Boolean))];
  let lastError: unknown;
  for (const voice of voices) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await run(config.tts.python, ["scripts/edge_tts_words.py", textFile, voice, config.tts.edgeRate, audioPath, wordsFile]);
        const words = JSON.parse(fs.readFileSync(wordsFile, "utf8")) as Word[];
        if (words.length === 0) throw new Error("no word timings");
        if (voice !== config.tts.edgeVoice) console.warn(`[tts] used fallback voice ${voice}`);
        return { audioPath, words, durationMs: speechDurationMs(words) };
      } catch (err) {
        lastError = err;
        const reason = ((err as { stderr?: string }).stderr || (err as Error).message).trim().split("\n").at(-1);
        console.warn(`[tts] ${voice} attempt ${attempt} failed: ${reason}`);
        await sleep(attempt * 10_000);
      }
    }
  }
  throw lastError;
}

async function elevenLabs(text: string, outDir: string): Promise<Speech> {
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${config.tts.elevenlabsVoice}/with-timestamps?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: { "xi-api-key": config.tts.elevenlabsKey, "content-type": "application/json" },
      body: JSON.stringify({ text, model_id: config.tts.elevenlabsModel }),
    },
  );
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${await res.text()}`);
  const data = (await res.json()) as {
    audio_base64: string;
    alignment: { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] };
  };

  const audioPath = path.join(outDir, "voice.mp3");
  fs.writeFileSync(audioPath, Buffer.from(data.audio_base64, "base64"));

  // Group character timings into words.
  const { characters, character_start_times_seconds: starts, character_end_times_seconds: ends } = data.alignment;
  const words: Word[] = [];
  let current: Word | null = null;
  characters.forEach((ch, i) => {
    if (/\s/.test(ch)) {
      if (current) words.push(current);
      current = null;
      return;
    }
    if (!current) current = { text: "", startMs: starts[i] * 1000, endMs: ends[i] * 1000 };
    current.text += ch;
    current.endMs = ends[i] * 1000;
  });
  if (current) words.push(current);

  return { audioPath, words, durationMs: speechDurationMs(words) };
}

/** Speech length = end of the last spoken word plus a short breath. */
function speechDurationMs(words: Word[]): number {
  return Math.round((words.at(-1)?.endMs ?? 0) + 300);
}

export async function synthesize(text: string, outDir: string): Promise<Speech> {
  fs.mkdirSync(outDir, { recursive: true });
  const speech = config.tts.provider === "elevenlabs" ? await elevenLabs(text, outDir) : await edgeTts(text, outDir);
  if (speech.words.length === 0) throw new Error("TTS returned no word timings");
  return speech;
}
