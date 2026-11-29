import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { theme } from "./theme";

/** Slowly drifting gradient blobs over a faint grid. */
export const Background: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{ backgroundColor: theme.bg, overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          width: 1100,
          height: 1100,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${theme.accent2} 0%, transparent 65%)`,
          opacity: 0.55,
          left: -350,
          top: -200,
          translate: `${Math.sin(frame / 90) * 120}px ${Math.cos(frame / 110) * 80}px`,
        }}
      />
      <div
        style={{
          position: "absolute",
          width: 900,
          height: 900,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${theme.accent} 0%, transparent 65%)`,
          opacity: 0.18,
          right: -300,
          bottom: 100,
          translate: `${Math.cos(frame / 100) * 100}px ${Math.sin(frame / 80) * 120}px`,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)",
          backgroundSize: "90px 90px",
          translate: `0px ${interpolate(frame, [0, 900], [0, -90], { extrapolateRight: "extend" }) % 90}px`,
        }}
      />
    </AbsoluteFill>
  );
};
