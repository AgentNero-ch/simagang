import type { Config } from "tailwindcss";

// Token warna diambil dari halaman Pengumuman & palette SiMagang.
// TODO: cocokkan ulang dengan section "colour palette" di Figma.
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: "#315780", dark: "#263B5B", mid: "#527BA5", light: "#91B1D1", soft: "#EAF1F8", tint: "#F5F8FC", line: "#E2EAF2" },
        ink: { DEFAULT: "#263B5B", muted: "#718096", faint: "#91A0B2" },
      },
      fontFamily: {
        sans: ["var(--font-jakarta)", "ui-sans-serif", "system-ui", "sans-serif"],
        editorial: ["var(--font-newsreader)", "Georgia", '"Times New Roman"', "serif"],
      },
      boxShadow: { card: "0 14px 35px rgba(49,87,128,0.09)" },
    },
  },
  plugins: [],
};
export default config;
