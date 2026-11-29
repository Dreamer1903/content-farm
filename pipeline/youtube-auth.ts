/**
 * One-time helper: get a YouTube refresh token.
 * Run on your own computer: npm run youtube:auth
 * Requires YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET (OAuth client of type "Desktop app").
 */
import http from "node:http";
import { auth } from "@googleapis/youtube";
import { config } from "./config";

const PORT = 53682;
const redirect = `http://127.0.0.1:${PORT}`;
const oauth = new auth.OAuth2(config.youtube.clientId, config.youtube.clientSecret, redirect);

const url = oauth.generateAuthUrl({
  access_type: "offline",
  prompt: "consent",
  scope: ["https://www.googleapis.com/auth/youtube.upload"],
});

console.log(`Open this URL in your browser and allow access:\n\n${url}\n`);

const server = http.createServer(async (req, res) => {
  const code = new URL(req.url ?? "/", redirect).searchParams.get("code");
  if (!code) {
    res.end("No code in the request");
    return;
  }
  const { tokens } = await oauth.getToken(code);
  res.end("Done. You can close this tab and return to the terminal.");
  console.log(`\nYOUTUBE_REFRESH_TOKEN=${tokens.refresh_token}\n`);
  server.close();
});
server.listen(PORT, "127.0.0.1");
