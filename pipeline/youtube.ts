import fs from "node:fs";
import { auth, youtube } from "@googleapis/youtube";
import { config } from "./config";

export function youtubeEnabled(): boolean {
  const { clientId, clientSecret, refreshToken } = config.youtube;
  return Boolean(clientId && clientSecret && refreshToken);
}

export function youtubeClient() {
  const { clientId, clientSecret, refreshToken } = config.youtube;
  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error("YouTube credentials missing: set YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REFRESH_TOKEN");
  }
  const oauth = new auth.OAuth2(clientId, clientSecret);
  oauth.setCredentials({ refresh_token: refreshToken });
  return youtube({ version: "v3", auth: oauth });
}

export async function uploadShort(opts: {
  file: string;
  title: string;
  description: string;
  tags: string[];
}): Promise<string> {
  const yt = youtubeClient();
  const res = await yt.videos.insert({
    part: ["snippet", "status"],
    requestBody: {
      snippet: {
        title: opts.title,
        description: opts.description,
        tags: opts.tags,
        categoryId: config.youtube.categoryId,
        defaultLanguage: config.language,
        defaultAudioLanguage: config.language,
      },
      status: {
        privacyStatus: config.youtube.privacy,
        selfDeclaredMadeForKids: false,
        containsSyntheticMedia: config.youtube.containsSyntheticMedia,
      },
    },
    media: { body: fs.createReadStream(opts.file) },
  });
  if (!res.data.id) throw new Error("YouTube upload returned no video id");
  return res.data.id;
}
