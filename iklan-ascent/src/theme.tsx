import { loadFont as loadDisplay } from "@remotion/google-fonts/PlusJakartaSans";
import { loadFont as loadText } from "@remotion/google-fonts/Inter";

// Warna dan huruf mengikuti aplikasi Ascent (src/styles.css di proyek utama).
export const display = loadDisplay("normal", {
  weights: ["600", "700", "800"],
  subsets: ["latin"],
}).fontFamily;

export const text = loadText("normal", {
  weights: ["400", "500", "600"],
  subsets: ["latin"],
}).fontFamily;

export const rp = (n: number) =>
  "Rp " +
  Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");

// Logo Ascent: anak tangga naik. `progress` 0..1 menggambar garisnya.
export const Mark: React.FC<{ size: number; progress?: number }> = ({
  size,
  progress = 1,
}) => (
  <svg width={size} height={size} viewBox="0 0 512 512">
    <rect width="512" height="512" rx="116" fill="#121512" />
    <path
      d="M112 400h104v-96h96v-96h96V104"
      fill="none"
      stroke="#a8ec6c"
      strokeWidth="52"
      strokeDasharray={688}
      strokeDashoffset={688 * (1 - progress)}
    />
  </svg>
);
