/**
 * One full cycle of the content farm:
 *   news → script (Claude) → voice (TTS) → video (Remotion) → YouTube.
 *
 * Flags:
 *   --dry-run          render only, don't upload or record the story as used
 *   --fixture <file>   skip news + Claude, use a saved script JSON (for testing)
 *   --silent           skip TTS, fake word timings (for testing the render)
 *   --only <platform>  publish only to youtube or telegram (the sample script needs this to publish)
 */
import Anthropic from "@anthropic-ai/sdk";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { config } from "./config";
import { pickMusic } from "./music";
import { renderVideo } from "./render";
import { validateScript, writeScript, type VideoScript } from "./script";
import { collectCandidates, type Candidate } from "./sources";
import { loadState, normalizeUrl, saveState, type PublishedItem } from "./state";
import { buildScenes, wordsToCaptions } from "./timeline";
import { synthesize, type Speech } from "./tts";
import { buildTelegramCaption, sendToTelegram, telegramEnabled } from "./telegram";
import { uploadShort, youtubeEnabled } from "./youtube";

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const option = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

const fixture = option("--fixture");
const silent = flag("--silent");
/** Publish only to this platform (e.g. "telegram"), for testing a newly connected one. */
const only = (option("--only") ?? process.env.ONLY_PLATFORM ?? "").trim();
// The sample script is never published everywhere by accident: it needs an explicit --only.
const dryRun = flag("--dry-run") || process.env.DRY_RUN === "true" || Boolean(fixture && !only);
const want = (platform: string) => !only || only === platform;

async function getScript(): Promise<{ script: VideoScript; story: Candidate }> {
  if (fixture) {
    const data = JSON.parse(fs.readFileSync(fixture, "utf8")) as { script: VideoScript; story: Candidate };
    validateScript(data.script);
    return data;
  }
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    throw new Error(
      "ANTHROPIC_API_KEY не задан. Добавьте его в GitHub: Settings → Secrets and variables → Actions → New repository secret.",
    );
  }
  const key = (process.env.ANTHROPIC_API_KEY ?? "").trim();
  if (key) {
    // Log only the shape of the key, never the key itself.
    const looksRight = key.startsWith("sk-ant-");
    console.log(`[script] API key: ${key.length} chars${looksRight ? "" : ", does not start with sk-ant- (is it an Anthropic key?)"}`);
  }
  const state = loadState();
  const used = new Set(state.published.map((p) => normalizeUrl(p.url)));
  const candidates = await collectCandidates(used);
  console.log(`[sources] ${candidates.length} candidates`);
  if (candidates.length === 0) throw new Error("No fresh stories found");

  for (let attempt = 1; ; attempt++) {
    try {
      return await writeScript(candidates);
    } catch (err) {
      if (attempt >= 2 || err instanceof Anthropic.AuthenticationError) throw err;
      console.warn(`[script] attempt ${attempt} failed, retrying: ${(err as Error).message}`);
    }
  }
}

function fakeSpeech(text: string): Speech {
  const words = text.split(/\s+/).filter(Boolean).map((w, i) => ({ text: w, startMs: i * 360, endMs: i * 360 + 330 }));
  return { audioPath: "", words, durationMs: words.length * 360 + 300 };
}

function buildDescription(script: VideoScript, story: Candidate): { description: string; tags: string[] } {
  const tags = [...new Set(["Shorts", ...script.hashtags.map((h) => h.replace(/^#/, "").replace(/\s+/g, ""))])].slice(0, 8);
  const description = `${script.description}\n\nИсточник: ${story.url}\n\n${tags.map((t) => `#${t}`).join(" ")}`;
  return { description: description.slice(0, 4900), tags };
}

async function main() {
  const runId = `${new Date().toISOString().slice(0, 10)}-${crypto.randomBytes(3).toString("hex")}`;
  const publicDir = path.join("public", "runs", runId);
  fs.mkdirSync("out", { recursive: true });
  console.log(`[run] ${runId}${dryRun ? " (dry run)" : ""}`);

  const { script, story } = await getScript();
  console.log(`[script] "${script.youtube_title}" ← ${story.title}`);
  // Save the script right away so it's in the artifacts even if a later step fails.
  fs.writeFileSync(path.join("out", `${runId}.script.json`), JSON.stringify({ script, story: { ...story, text: undefined } }, null, 2));

  const narration = script.scenes.map((s) => s.narration.trim()).join(" ");
  const speech = silent ? fakeSpeech(narration) : await synthesize(narration, publicDir);
  console.log(`[tts] ${speech.words.length} words, ${(speech.durationMs / 1000).toFixed(1)}s`);

  const musicSrc = await pickMusic(script.music_mood);

  const outFile = path.join("out", `${runId}.mp4`);
  try {
    await renderVideo(
      {
        audioSrc: speech.audioPath ? path.relative("public", speech.audioPath).split(path.sep).join("/") : "",
        durationMs: speech.durationMs,
        musicSrc,
        musicVolume: config.music.volume,
        captions: wordsToCaptions(speech.words),
        scenes: buildScenes(script, speech.words, speech.durationMs),
        brand: config.brand,
        sourceLabel: `Источник: ${story.source.replace(/\s*\(.*\)$/, "").split("|").at(-1)!.trim()}`,
      },
      outFile,
    );
  } finally {
    fs.rmSync(publicDir, { recursive: true, force: true });
  }
  console.log(`[render] ${outFile}`);

  const { description, tags } = buildDescription(script, story);
  fs.writeFileSync(
    path.join("out", `${runId}.json`),
    JSON.stringify({ script, story: { ...story, text: undefined }, description, tags }, null, 2),
  );

  if (dryRun) {
    console.log("[run] dry run: skipping upload");
    return;
  }

  // Publish to every configured platform. One failing must not block the others.
  const published: Partial<PublishedItem> = {};
  const failures: string[] = [];

  if (youtubeEnabled() && want("youtube")) {
    try {
      published.videoId = await uploadShort({ file: outFile, title: script.youtube_title, description, tags });
      console.log(`[youtube] https://youtube.com/shorts/${published.videoId}`);
    } catch (err) {
      failures.push("youtube");
      console.error(`[youtube] failed: ${(err as Error).message}`);
    }
  }

  if (telegramEnabled() && want("telegram")) {
    try {
      published.telegramMessageId = await sendToTelegram({
        file: outFile,
        durationSec: speech.durationMs / 1000,
        caption: buildTelegramCaption({ title: script.youtube_title, description: script.description, sourceUrl: story.url, tags }),
      });
      console.log(`[telegram] posted message ${published.telegramMessageId}`);
    } catch (err) {
      failures.push("telegram");
      console.error(`[telegram] failed: ${(err as Error).message}`);
    }
  }

  const anyPublished = published.videoId || published.telegramMessageId;
  // Test runs with the sample script are not real stories: don't record them.
  if (anyPublished && !fixture) {
    const state = loadState();
    state.published.push({ url: normalizeUrl(story.url), title: script.youtube_title, date: new Date().toISOString(), ...published });
    saveState(state);
  }
  if (!youtubeEnabled() && !telegramEnabled()) throw new Error("No platform configured: add YouTube or Telegram secrets");
  if (failures.length) throw new Error(`Publishing failed on: ${failures.join(", ")}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
