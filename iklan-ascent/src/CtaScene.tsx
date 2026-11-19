import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
} from "remotion";
import { display, text } from "./theme";

// Adegan 6: penutup dan ajakan.
export const CtaScene: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill
      name="Ajakan"
      style={{
        backgroundColor: "#121512",
        justifyContent: "center",
        alignItems: "center",
        padding: 80,
      }}
    >
      <Interactive.Div
        name="Logo"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 30,
          fontFamily: display,
          fontSize: 96,
          fontWeight: 800,
          letterSpacing: -3,
          color: "#ffffff",
          opacity: interpolate(frame, [12, 26], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        <svg width="120" height="120" viewBox="0 0 512 512">
          <rect width="512" height="512" rx="116" fill="#a8ec6c" />
          <path
            d="M112 400h104v-96h96v-96h96V104"
            fill="none"
            stroke="#121512"
            strokeWidth="52"
          />
        </svg>
        Ascent
      </Interactive.Div>

      <Interactive.Div
        name="Slogan"
        style={{
          fontFamily: display,
          fontSize: 116,
          fontWeight: 800,
          letterSpacing: -4,
          lineHeight: 1.05,
          textAlign: "center",
          color: "#ffffff",
          marginTop: 80,
          opacity: interpolate(frame, [22, 36], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(frame, [22, 46], ["0px 50px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        Naik satu
        <br />
        anak tangga
        <br />
        <span style={{ color: "#a8ec6c" }}>tiap minggu.</span>
      </Interactive.Div>

      <Interactive.Div
        name="Tombol"
        style={{
          fontFamily: display,
          fontSize: 54,
          fontWeight: 700,
          color: "#121512",
          backgroundColor: "#a8ec6c",
          borderRadius: 70,
          padding: "38px 76px",
          marginTop: 100,
          opacity: interpolate(frame, [48, 60], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          scale: interpolate(frame, [48, 70], [0.85, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
            output: "perceptual-scale",
          }),
        }}
      >
        Mulai catat gratis
      </Interactive.Div>

      <Interactive.Div
        name="Keterangan"
        style={{
          fontFamily: text,
          fontSize: 44,
          color: "#b7c0b3",
          marginTop: 44,
          opacity: interpolate(frame, [62, 78], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        Mentor keuangan AI-mu.
      </Interactive.Div>
    </AbsoluteFill>
  );
};
