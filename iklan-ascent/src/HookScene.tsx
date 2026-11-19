import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
} from "remotion";
import { display, rp, text } from "./theme";

// Adegan 1: masalahnya. Gaji Rp 2,5 jt menyusut jadi Rp 155 rb (persona data contoh aplikasi).
export const HookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const amount = interpolate(frame, [22, 78], [2_500_000, 155_000], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.5, 0, 0.2, 1),
  });

  return (
    <AbsoluteFill
      name="Hook"
      style={{
        backgroundColor: "#121512",
        justifyContent: "center",
        padding: 80,
      }}
    >
      <Interactive.Div
        name="Label tanggal"
        style={{
          fontFamily: text,
          fontSize: 52,
          fontWeight: 500,
          color: "#b7c0b3",
          opacity: interpolate(frame, [0, 14], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        {frame < 70 ? "Tanggal 1. Gajian." : "Tanggal 28. Tinggal segini."}
      </Interactive.Div>

      <Interactive.Div
        name="Angka saldo"
        style={{
          fontFamily: display,
          fontSize: 128,
          fontWeight: 800,
          letterSpacing: -4,
          fontVariantNumeric: "tabular-nums",
          color: "#ffffff",
          marginTop: 20,
          opacity: interpolate(frame, [4, 18], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(frame, [4, 24], ["0px 40px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        {rp(amount)}
      </Interactive.Div>

      <Interactive.Div
        name="Pertanyaan"
        style={{
          fontFamily: display,
          fontSize: 112,
          fontWeight: 800,
          letterSpacing: -3,
          lineHeight: 1.05,
          color: "#a8ec6c",
          marginTop: 90,
          opacity: interpolate(frame, [88, 100], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(frame, [88, 110], ["0px 60px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        Uangnya
        <br />
        ke mana?
      </Interactive.Div>
    </AbsoluteFill>
  );
};
