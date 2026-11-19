import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
} from "remotion";
import { display, text } from "./theme";

// Judul misi diambil dari templat di src/engine.ts aplikasi.
const MISSIONS = [
  "Catat semua transaksi 7 hari berturut-turut",
  "Periksa 10 lowongan untuk skill-mu",
  "Pilih 1 skill pendamping dan belajar 2 jam",
];

// Adegan 5: misi mingguan (fitur Ascent Plus).
export const MissionScene: React.FC = () => {
  const frame = useCurrentFrame();
  const done = MISSIONS.filter((_, i) => frame >= 78 + i * 24).length;

  return (
    <AbsoluteFill
      name="Misi"
      style={{ backgroundColor: "#c9d5c0", padding: 80, justifyContent: "center" }}
    >
      <Interactive.Div
        name="Judul"
        style={{
          fontFamily: display,
          fontSize: 96,
          fontWeight: 800,
          letterSpacing: -3,
          lineHeight: 1.05,
          color: "#121512",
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
        Lalu tiga langkah kecil, tiap minggu.
      </Interactive.Div>

      <Interactive.Div
        name="Kartu misi"
        style={{
          marginTop: 110,
          borderRadius: 56,
          padding: 64,
          backgroundColor: "#ffffff",
          opacity: interpolate(frame, [30, 44], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(frame, [30, 58], ["0px 120px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div
            style={{
              fontFamily: display,
              fontSize: 60,
              fontWeight: 800,
              letterSpacing: -1,
              color: "#121512",
            }}
          >
            Misi minggu ini
          </div>
          <div
            style={{
              fontFamily: text,
              fontSize: 44,
              fontWeight: 600,
              color: "#2c650a",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {done} dari 3
          </div>
        </div>

        {MISSIONS.map((title, i) => {
          const at = 78 + i * 24;
          return (
            <div
              key={title}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 34,
                marginTop: 54,
                opacity: interpolate(frame, [46 + i * 8, 60 + i * 8], [0, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                }),
              }}
            >
              <div
                style={{
                  flex: "none",
                  width: 84,
                  height: 84,
                  borderRadius: 42,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  border: "5px solid #121512",
                  backgroundColor: frame >= at ? "#a8ec6c" : "#ffffff",
                  scale: interpolate(frame, [at, at + 5, at + 14], [1, 1.25, 1], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  }),
                }}
              >
                <svg width="46" height="46" viewBox="0 0 24 24">
                  <path
                    d="M5 12.5l4.5 4.5L19 7.5"
                    fill="none"
                    stroke="#121512"
                    strokeWidth="3.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={21}
                    strokeDashoffset={interpolate(frame, [at, at + 10], [21, 0], {
                      extrapolateLeft: "clamp",
                      extrapolateRight: "clamp",
                    })}
                  />
                </svg>
              </div>
              <div
                style={{
                  fontFamily: text,
                  fontSize: 48,
                  fontWeight: 500,
                  lineHeight: 1.25,
                  color: frame >= at ? "#4d5749" : "#121512",
                }}
              >
                {title}
              </div>
            </div>
          );
        })}
      </Interactive.Div>

      <Interactive.Div
        name="Catatan Plus"
        style={{
          fontFamily: text,
          fontSize: 44,
          fontWeight: 500,
          color: "#4d5749",
          marginTop: 60,
          opacity: interpolate(frame, [130, 146], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        Misi mingguan tersedia di Ascent Plus.
      </Interactive.Div>
    </AbsoluteFill>
  );
};
