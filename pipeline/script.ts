import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { config } from "./config";
import type { Candidate } from "./sources";

export const VideoScriptSchema = z.object({
  chosen_id: z.string().describe("id of the candidate story the video is about"),
  why_chosen: z.string().describe("one sentence: why this story will interest the audience"),
  youtube_title: z.string().describe("catchy but truthful title, max 90 characters, no hashtags"),
  scenes: z
    .array(
      z.object({
        narration: z.string().describe("what the voice says in this scene: 1-2 short spoken sentences"),
        headline: z.string().describe("on-screen headline for this scene, 2-6 words"),
        kicker: z
          .string()
          .nullable()
          .describe("optional big accent shown above the headline: a number, amount or one key word (max 12 chars), or null"),
      }),
    )
    .describe("4 to 7 scenes; the first one is the hook"),
  music_mood: z
    .enum(["upbeat", "inspiring", "tense", "chill"])
    .describe("background music mood that fits the story: upbeat (growth, launches), inspiring (founder stories, big wins), tense (failures, risks, conflicts), chill (explainers, calm trends)"),
  description: z.string().describe("YouTube description: 2-3 sentences plus the source name"),
  hashtags: z.array(z.string()).describe("3 to 6 hashtags without the # sign, the first one is Shorts"),
});

export type VideoScript = z.infer<typeof VideoScriptSchema>;

const SYSTEM = `You write scripts for vertical short videos (YouTube Shorts / Reels / TikTok) about ${config.niche}.

Write everything the viewer sees or hears in this language: ${config.language}.

How to pick the story:
- Choose the ONE candidate that a broad audience interested in startups will find most surprising or useful: a big raise, an unusual business model, a fast-growing product, a notable failure, a clever launch.
- Skip stories that are mostly politics, crime, or paywalled teasers without facts.

How to write:
- Total narration: 110-150 words (about 45-55 seconds of speech).
- Scene 1 is the hook: a surprising fact or question in the first sentence. No greetings, no "in this video".
- Then: what the company does, the key numbers, why it matters or what we can learn from it.
- Final scene: one short takeaway plus a question to the viewer to drive comments.
- Plain conversational spoken language, short sentences. Write numbers and amounts the way they are spoken ("12 миллионов долларов", not "$12M"); avoid abbreviations, URLs and symbols in narration, because it goes straight to text-to-speech.
- Facts only from the provided article text. Never invent numbers, names, dates or quotes. If a detail is not in the text, leave it out.
- Headlines and kickers summarise the scene; they don't repeat the narration word for word.`;

export async function writeScript(candidates: Candidate[]): Promise<{ script: VideoScript; story: Candidate }> {
  // Trim: secrets pasted into web forms often carry a stray space or newline.
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  const client = new Anthropic(apiKey ? { apiKey } : {});

  const material = candidates
    .map(
      (c) =>
        `<candidate id="${c.id}">\n<title>${c.title}</title>\n<source>${c.source}</source>\n<published>${c.publishedAt}</published>\n<text>${c.text}</text>\n</candidate>`,
    )
    .join("\n\n");

  const response = await client.beta.messages.parse({
    model: config.model,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: betaZodOutputFormat(VideoScriptSchema) },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: `Here are today's candidate stories:\n\n${material}\n\nPick one and write the video script.`,
      },
    ],
  });

  if (response.stop_reason === "refusal") {
    throw new Error(`Claude declined: ${response.stop_details?.category ?? "unknown"} ${response.stop_details?.explanation ?? ""}`);
  }
  if (response.stop_reason === "max_tokens" || !response.parsed_output) {
    throw new Error(`No valid script returned (stop_reason=${response.stop_reason})`);
  }

  const script = response.parsed_output;
  const story = candidates.find((c) => c.id === script.chosen_id);
  if (!story) throw new Error(`Claude chose unknown candidate ${script.chosen_id}`);
  validateScript(script);
  return { script, story };
}

/** Sanity checks that the schema itself can't express. */
export function validateScript(script: VideoScript): void {
  const words = script.scenes.map((s) => s.narration).join(" ").split(/\s+/).filter(Boolean).length;
  if (script.scenes.length < 3 || script.scenes.length > 8) throw new Error(`Bad scene count: ${script.scenes.length}`);
  if (words < 60 || words > 220) throw new Error(`Narration length out of range: ${words} words`);
  script.youtube_title = script.youtube_title.slice(0, 95);
  for (const s of script.scenes) if (s.kicker && s.kicker.length > 14) s.kicker = null;
}
