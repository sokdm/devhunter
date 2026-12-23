import type { Config } from "tailwindcss";
const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: { colors: { brand: { 50: "#eef0ff", 500: "#5b55ec", 600: "#4a44d8", 700: "#3d37b0", 900: "#292670", 950: "#17143d" }, ink: { 800: "#1c1940", 900: "#12102a", 950: "#0b0a1a" }, mist: { 100: "#efeff6", 200: "#dcdce8" } }, fontFamily: { sans: ["ui-sans-system", "system-ui", "sans-serif"] } } },
  plugins: [],
};
export default config;
