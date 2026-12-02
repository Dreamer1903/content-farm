import { Composition, type CalculateMetadataFunction } from "remotion";
import { ShortVideo } from "./video/ShortVideo";
import type { ShortVideoProps } from "./video/types";

const FPS = 30;
const TAIL_MS = 700;

const calculateMetadata: CalculateMetadataFunction<ShortVideoProps> = ({ props }) => ({
  durationInFrames: Math.ceil(((props.durationMs + TAIL_MS) / 1000) * FPS),
});

const sampleWords = "Этот стартап за год вырос с нуля до миллиона пользователей. И вот как им это удалось.".split(" ");

const defaultProps: ShortVideoProps = {
  audioSrc: "",
  durationMs: 6000,
  musicSrc: "",
  musicVolume: 0.08,
  brand: "Стартап за минуту",
  sourceLabel: "Источник: TechCrunch",
  captions: sampleWords.map((w, i) => ({
    text: (i === 0 ? "" : " ") + w,
    startMs: i * 400,
    endMs: i * 400 + 380,
    timestampMs: i * 400 + 190,
    confidence: 1,
  })),
  scenes: [
    { startMs: 0, endMs: 3000, headline: "С нуля до миллиона за год", kicker: "1 000 000" },
    { startMs: 3000, endMs: 6000, headline: "Как им это удалось?", kicker: null },
  ],
};

export const RemotionRoot: React.FC = () => (
  <Composition
    id="ShortVideo"
    component={ShortVideo}
    durationInFrames={180}
    fps={FPS}
    width={1080}
    height={1920}
    defaultProps={defaultProps}
    calculateMetadata={calculateMetadata}
  />
);
