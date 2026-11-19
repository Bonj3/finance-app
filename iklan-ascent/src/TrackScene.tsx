import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
} from "remotion";
import { display, Mark, rp, text } from "./theme";

const TXS = [
  { note: "Gaji bulanan", cat: "Gaji", amount: 2_500_000 },
  { note: "Sewa kos", cat: "Tempat tinggal", amount: -750_000 },
  { note: "Makan harian", cat: "Makan", amount: -140_000 },
  { note: "Nongkrong", cat: "Hiburan", amount: -60_000 },
];

// Adegan 3: mencatat. Layar Beranda aplikasi di dalam ponsel.
export const TrackScene: React.FC = () => {
  const frame = useCurrentFrame();
  const sisa = interpolate(frame, [40, 85], [0, 155_000], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  const bar = interpolate(frame, [70, 110], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  return (
    <AbsoluteFill name="Catat" style={{ backgroundColor: "#c9d5c0" }}>
      <Interactive.Div
        name="Judul"
        style={{
          position: "absolute",
          left: 80,
          right: 80,
          top: 120,
          fontFamily: display,
          fontSize: 96,
          fontWeight: 800,
          letterSpacing: -3,
          lineHeight: 1.05,
          color: "#121512",
          opacity: interpolate(frame, [8, 22], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(frame, [8, 30], ["0px 40px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        Catat uang masuk dan keluar.
      </Interactive.Div>

      <Interactive.Div
        name="Subjudul"
        style={{
          position: "absolute",
          left: 80,
          right: 80,
          top: 350,
          fontFamily: text,
          fontSize: 48,
          fontWeight: 500,
          color: "#4d5749",
          opacity: interpolate(frame, [22, 38], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        Sisa uangmu langsung kelihatan.
      </Interactive.Div>

      <Interactive.Div
        name="Ponsel"
        style={{
          position: "absolute",
          left: 150,
          top: 500,
          width: 780,
          height: 1600,
          borderRadius: 96,
          border: "16px solid #121512",
          backgroundColor: "#c9d5c0",
          boxShadow: "0 60px 120px rgba(18, 21, 18, 0.35)",
          overflow: "hidden",
          padding: 40,
          translate: interpolate(frame, [14, 50], ["0px 900px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            marginTop: 30,
            fontFamily: display,
            fontSize: 38,
            fontWeight: 700,
            color: "#121512",
          }}
        >
          <Mark size={52} />
          Ascent
        </div>
        <div
          style={{
            fontFamily: display,
            fontSize: 60,
            fontWeight: 800,
            letterSpacing: -2,
            color: "#121512",
            margin: "34px 0 26px",
          }}
        >
          November 2026
        </div>

        <div
          style={{
            borderRadius: 44,
            padding: 40,
            background: "linear-gradient(135deg, #262d25, #0d100d)",
            color: "#ffffff",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              fontFamily: display,
              fontSize: 30,
              fontWeight: 700,
            }}
          >
            <Mark size={36} /> Ascent
          </div>
          <div
            style={{
              width: 84,
              height: 60,
              borderRadius: 14,
              backgroundColor: "#a8ec6c",
              margin: "36px 0 30px",
            }}
          />
          <div style={{ fontFamily: text, fontSize: 30, color: "#b7c0b3" }}>
            Sisa uang bulan ini
          </div>
          <div
            style={{
              fontFamily: display,
              fontSize: 88,
              fontWeight: 800,
              letterSpacing: -3,
              fontVariantNumeric: "tabular-nums",
              marginTop: 4,
            }}
          >
            {rp(sisa)}
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontFamily: text,
              fontSize: 28,
              color: "#b7c0b3",
              marginTop: 26,
            }}
          >
            <span>Azlan</span>
            <span>11/26</span>
          </div>
        </div>

        <div
          style={{
            borderRadius: 40,
            padding: 34,
            backgroundColor: "#ffffff",
            marginTop: 24,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontFamily: text,
              fontSize: 24,
              whiteSpace: "nowrap",
              color: "#4d5749",
            }}
          >
            <span>Uangmu dipakai untuk apa</span>
            <span>masuk {rp(2_500_000)}</span>
          </div>
          <div
            style={{
              display: "flex",
              height: 30,
              borderRadius: 15,
              overflow: "hidden",
              backgroundColor: "#e6eae1",
              marginTop: 22,
            }}
          >
            <div style={{ width: `${88.6 * bar}%`, backgroundColor: "#121512" }} />
            <div style={{ width: `${5.2 * bar}%`, backgroundColor: "#86d045" }} />
          </div>
          <div
            style={{
              display: "flex",
              gap: 30,
              fontFamily: text,
              fontSize: 26,
              color: "#4d5749",
              marginTop: 18,
            }}
          >
            <span>● Kebutuhan</span>
            <span style={{ color: "#2c650a" }}>● Keinginan</span>
          </div>
        </div>

        <div
          style={{
            borderRadius: 40,
            padding: "10px 34px",
            backgroundColor: "#ffffff",
            marginTop: 24,
          }}
        >
          {TXS.map((t, i) => (
            <div
              key={t.note}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "24px 0",
                borderTop: i ? "2px solid #e6eae1" : "none",
                opacity: interpolate(frame, [95 + i * 9, 109 + i * 9], [0, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                }),
              }}
            >
              <div>
                <div
                  style={{
                    fontFamily: text,
                    fontSize: 32,
                    fontWeight: 600,
                    color: "#121512",
                  }}
                >
                  {t.note}
                </div>
                <div style={{ fontFamily: text, fontSize: 26, color: "#4d5749" }}>
                  {t.cat}
                </div>
              </div>
              <div
                style={{
                  fontFamily: display,
                  fontSize: 32,
                  fontWeight: 700,
                  color: t.amount > 0 ? "#2c650a" : "#121512",
                }}
              >
                {t.amount > 0 ? "+" : "−"}
                {rp(Math.abs(t.amount))}
              </div>
            </div>
          ))}
        </div>
      </Interactive.Div>
    </AbsoluteFill>
  );
};
