import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: { colors: { ink: "#172331", muted: "#728092", brand: "#246b58", mint: "#eaf5ef", line: "#e7ece9" }, boxShadow: { card: "0 12px 40px rgba(27,52,43,.06)" } } },
  plugins: []
};
export default config;
