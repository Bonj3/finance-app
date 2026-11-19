import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
} from "remotion";
import { display, Mark, text } from "./theme";

// Adegan 2: perkenalan merek.
export const BrandScene: React.FC = () => {
  const frame = useCurrentFrame();
  const draw = interpolate(frame, [18, 60], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.45, 0, 0.2, 1),
  });

  return (
    <AbsoluteFill
      name="Merek"
      style={{
        backgroundColor: "#c9d5c0",
        justifyContent: "center",
        alignItems: "center",
        padding: 80,
      }}
    >
      <Interactive.Div
        name="Logo"
        style={{
          scale: interpolate(frame, [10, 34], [0.7, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
            output: "perceptual-scale",
          }),
          opacity: interpolate(frame, [10, 22], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        <Mark size={300} progress={draw} />
      </Interactive.Div>

      <Interactive.Div
        name="Nama"
        style={{
          fontFamily: display,
          fontSize: 168,
          fontWeight: 800,
          letterSpacing: -6,
          color: "#121512",
          marginTop: 50,
          opacity: interpolate(frame, [48, 62], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(frame, [48, 70], ["0px 40px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        Ascent
      </Interactive.Div>

      <Interactive.Div
        name="Tagline"
        style={{
          fontFamily: text,
          fontSize: 54,
          fontWeight: 500,
          lineHeight: 1.3,
          textAlign: "center",
          color: "#4d5749",
          marginTop: 24,
          opacity: interpolate(frame, [68, 84], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        Mentor keuangan AI
        <br />
        yang bantu kamu cari tahu.
      </Interactive.Div>
    </AbsoluteFill>
  );
};
