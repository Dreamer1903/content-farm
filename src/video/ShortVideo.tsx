import { AbsoluteFill, Html5Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Background } from "./Background";
import { Captions } from "./Captions";
import { SceneCard } from "./SceneCard";
import { theme } from "./theme";
import type { ShortVideoProps } from "./types";

const TopBar: React.FC<{ brand: string }> = ({ brand }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return (
    <AbsoluteFill style={{ padding: `${theme.safeTop}px ${theme.safeX}px 0`, fontFamily: theme.fontFamily }}>
      <div style={{ height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.15)", overflow: "hidden" }}>
        <div
          style={{
            height: "100%",
            backgroundColor: theme.accent,
            width: `${interpolate(frame, [0, durationInFrames - 1], [0, 100], { extrapolateRight: "clamp" })}%`,
          }}
        />
      </div>
      <div
        style={{
          marginTop: 36,
          alignSelf: "flex-start",
          padding: "12px 26px",
          borderRadius: 999,
          backgroundColor: "rgba(255,255,255,0.1)",
          border: "2px solid rgba(255,255,255,0.2)",
          color: theme.text,
          fontSize: 40,
          fontWeight: 600,
        }}
      >
        {brand}
      </div>
    </AbsoluteFill>
  );
};

export const ShortVideo: React.FC<ShortVideoProps> = ({
  audioSrc,
  musicSrc,
  musicVolume,
  captions,
  scenes,
  brand,
  sourceLabel,
}) => {
  const { fps, durationInFrames } = useVideoConfig();

  return (
    <AbsoluteFill>
      <Background />
      {scenes.map((scene, i) => {
        const from = Math.round((scene.startMs / 1000) * fps);
        const isLast = i === scenes.length - 1;
        const to = isLast ? Infinity : Math.round((scene.endMs / 1000) * fps);
        return (
          <Sequence key={i} from={from} durationInFrames={to - from} layout="none">
            <SceneCard scene={scene} />
          </Sequence>
        );
      })}
      <Captions captions={captions} />
      <TopBar brand={brand} />
      {sourceLabel ? (
        <AbsoluteFill
          style={{
            justifyContent: "flex-end",
            padding: `0 ${theme.safeX}px 170px`,
            fontFamily: theme.fontFamily,
            color: theme.muted,
            fontSize: 32,
            fontWeight: 600,
          }}
        >
          {sourceLabel}
        </AbsoluteFill>
      ) : null}
      {audioSrc ? <Html5Audio src={staticFile(audioSrc)} /> : null}
      {musicSrc ? (
        <Html5Audio
          src={staticFile(musicSrc)}
          loop
          loopVolumeCurveBehavior="extend"
          // Fade in over 0.5s, fade out over the last 1s.
          volume={(f) =>
            interpolate(f, [0, 0.5 * fps, durationInFrames - fps, durationInFrames], [0, musicVolume, musicVolume, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })
          }
        />
      ) : null}
    </AbsoluteFill>
  );
};
