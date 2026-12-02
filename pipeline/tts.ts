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

type Alignment = { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] };

async function elevenLabsRequest(text: string, model: string) {
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${config.tts.elevenlabsVoice}/with-timestamps?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: { "xi-api-key": config.tts.elevenlabsKey, "content-type": "application/json" },
      body: JSON.stringify({
        text,
        model_id: model,
        voice_settings: { stability: 0.45, similarity_boost: 0.75, style: 0.15, speed: config.tts.elevenlabsSpeed },
      }),
    },
  );
  if (!res.ok) throw new Error(`ElevenLabs ${model} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()) as { audio_base64: string; alignment: Alignment | null };
  if (!data.alignment?.characters?.length) throw new Error(`ElevenLabs ${model}: no timestamps in response`);
  return data as { audio_base64: string; alignment: Alignment };
}

async function elevenLabs(text: string, outDir: string): Promise<Speech> {
  const key = config.tts.elevenlabsKey;
  // Log only the shape of the key (never the key) and the voice in use, to make setup problems obvious.
  console.log(
    `[tts] ElevenLabs key: ${key.length} chars${key.startsWith("sk_") ? "" : ", does not start with sk_"}; voice ${config.tts.elevenlabsVoice}${process.env.ELEVENLABS_VOICE_ID ? "" : " (default — ELEVENLABS_VOICE_ID variable not set)"}`,
  );
  let data: Awaited<ReturnType<typeof elevenLabsRequest>> | null = null;
  let lastError: unknown;
  for (const model of config.tts.elevenlabsModels) {
    try {
      data = await elevenLabsRequest(text, model);
      console.log(`[tts] ElevenLabs model ${model}`);
      break;
    } catch (err) {
      lastError = err;
      console.warn(`[tts] ${(err as Error).message}`);
    }
  }
  if (!data) throw lastError;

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
  let speech: Speech;
  if (config.tts.provider === "elevenlabs") {
    try {
      speech = await elevenLabs(text, outDir);
    } catch (err) {
      // Out of credits or service trouble: don't skip the video, use the free voice.
      console.warn(`[tts] ElevenLabs failed, falling back to Edge voice: ${(err as Error).message}`);
      speech = await edgeTts(text, outDir);
    }
  } else {
    speech = await edgeTts(text, outDir);
  }
  if (speech.words.length === 0) throw new Error("TTS returned no word timings");
  return speech;
}
