import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
} from "remotion";
import { display, text } from "./theme";

// Adegan 4: diagnosis. Kartu "Yang paling menahan keuanganmu" dari Beranda.
export const DiagnosisScene: React.FC = () => {
  const frame = useCurrentFrame();
  const share = interpolate(frame, [70, 120], [0, 88], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  return (
    <AbsoluteFill
      name="Diagnosis"
      style={{ backgroundColor: "#121512", padding: 80, justifyContent: "center" }}
    >
      <Interactive.Div
        name="Judul"
        style={{
          fontFamily: display,
          fontSize: 96,
          fontWeight: 800,
          letterSpacing: -3,
          lineHeight: 1.05,
          color: "#ffffff",
          opacity: interpolate(frame, [10, 24], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(frame, [10, 32], ["0px 40px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        Ascent mencari apa yang{" "}
        <span style={{ color: "#a8ec6c" }}>paling menahanmu.</span>
      </Interactive.Div>

      <Interactive.Div
        name="Kartu diagnosis"
        style={{
          marginTop: 110,
          borderRadius: 56,
          padding: 64,
          backgroundColor: "#ffffff",
          opacity: interpolate(frame, [34, 48], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(frame, [34, 62], ["0px 120px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        <div style={{ fontFamily: text, fontSize: 44, color: "#4d5749" }}>
          Yang paling menahan keuanganmu
        </div>
        <div
          style={{
            fontFamily: display,
            fontSize: 76,
            fontWeight: 800,
            letterSpacing: -2,
            lineHeight: 1.1,
            color: "#121512",
            marginTop: 26,
          }}
        >
          Pemasukanmu hampir habis untuk kebutuhan
        </div>

        <div
          style={{
            height: 44,
            borderRadius: 22,
            overflow: "hidden",
            backgroundColor: "#e6eae1",
            marginTop: 64,
          }}
        >
          <div
            style={{
              width: `${share}%`,
              height: "100%",
              borderRadius: 22,
              backgroundColor: "#121512",
            }}
          />
        </div>
        <div
          style={{
            fontFamily: text,
            fontSize: 46,
            lineHeight: 1.35,
            color: "#4d5749",
            marginTop: 36,
          }}
        >
          Dari tiap Rp 100 yang masuk,{" "}
          <b style={{ color: "#121512", fontWeight: 600 }}>
            Rp {Math.round(share)}
          </b>{" "}
          habis untuk kebutuhan pokok.
        </div>
      </Interactive.Div>

      <Interactive.Div
        name="Catatan"
        style={{
          fontFamily: text,
          fontSize: 46,
          lineHeight: 1.35,
          color: "#b7c0b3",
          marginTop: 70,
          opacity: interpolate(frame, [120, 136], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        Dijelaskan dengan bahasa sehari-hari, tanpa istilah keuangan.
      </Interactive.Div>
    </AbsoluteFill>
  );
};
