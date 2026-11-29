import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { Scene } from "./types";
import { theme } from "./theme";

/** Headline + optional big kicker for one scene. Rendered inside a <Sequence>. */
export const SceneCard: React.FC<{ scene: Scene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <AbsoluteFill
      style={{
        paddingLeft: theme.safeX,
        paddingRight: theme.safeX,
        paddingTop: 360,
        alignItems: "flex-start",
        fontFamily: theme.fontFamily,
      }}
    >
      {scene.kicker ? (
        <div
          style={{
            fontSize: 170,
            fontWeight: 800,
            color: theme.accent,
            lineHeight: 1,
            letterSpacing: -4,
            marginBottom: 30,
            scale: interpolate(frame, [0, 0.5 * fps], [0.6, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.spring({ damping: 12 }),
            }),
            opacity: interpolate(frame, [0, 0.2 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            transformOrigin: "left center",
          }}
        >
          {scene.kicker}
        </div>
      ) : null}
      <div
        style={{
          fontSize: 92,
          fontWeight: 800,
          color: theme.text,
          lineHeight: 1.08,
          letterSpacing: -1,
          maxWidth: 920,
          textWrap: "balance",
          translate: interpolate(frame, [0, 0.5 * fps], ["0px 60px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
          opacity: interpolate(frame, [0, 0.35 * fps], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        {scene.headline}
      </div>
    </AbsoluteFill>
  );
};
