import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: { page: "#F8F9FA", ink: "#212529", slate: { DEFAULT: "#1E293B" }, brand: { DEFAULT: "#2563EB", dark: "#1d4fd0", soft: "#EAF0FE" }, accent: "#06B6D4" },
      fontFamily: { sans: ["Inter", "ui-sans-serif", "system-ui", "Segoe UI", "Roboto", "sans-serif"] },
    },
  },
  plugins: [],
};
export default config;
