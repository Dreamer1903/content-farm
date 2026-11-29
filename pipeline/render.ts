import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import type { ShortVideoProps } from "../src/video/types";

/** Bundle the Remotion project (after the audio is in public/) and render an MP4. */
export async function renderVideo(props: ShortVideoProps, outFile: string): Promise<string> {
  const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
  const inputProps = props as unknown as Record<string, unknown>;
  const composition = await selectComposition({ serveUrl, id: "ShortVideo", inputProps });
  let lastLogged = -1;
  await renderMedia({
    serveUrl,
    composition,
    inputProps,
    codec: "h264",
    outputLocation: outFile,
    onProgress: ({ progress }) => {
      const pct = Math.floor(progress * 10) * 10;
      if (pct !== lastLogged) {
        lastLogged = pct;
        console.log(`[render] ${pct}%`);
      }
    },
  });
  return outFile;
}
