import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { 50: "#eef0ff", 100: "#dfe3ff", 200: "#c2c9ff", 300: "#9ea8ff", 400: "#7681f7", 500: "#5b55ec", 600: "#4a44d8", 700: "#3d37b0", 800: "#322d8c", 900: "#292670", 950: "#17143d" },
        accent: { 400: "#fbbf24", 500: "#f59e0b", 600: "#d97706" },
        ink: { 950: "#0b0a1a", 900: "#12102a", 800: "#1c1940", 700: "#2a2656" },
        mist: { 50: "#f7f7fb", 100: "#efeff6", 200: "#dcdce8", 300: "#b9b9cc" },
      },
      fontFamily: {
        sans: ["ui-sans-system", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"],
        display: ["ui-sans-system", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      borderRadius: { xl2: "1.25rem", xl3: "1.75rem" },
      boxShadow: {
        soft: "0 8px 30px rgba(20, 16, 60, 0.08)",
        lift: "0 16px 40px rgba(20, 16, 60, 0.14)",
        glow: "0 0 0 3px rgba(91, 85, 236, 0.25)",
      },
      keyframes: {
        fadeUp: { from: { opacity: "0", transform: "translateY(8px)" }, to: { opacity: "1", transform: "translateY(0)" } },
        marquee: { from: { transform: "translateX(0)" }, to: { transform: "translateX(-50%)" } },
        float: { "0%, 100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-10px)" } },
        floatSlow: { "0%, 100%": { transform: "translateY(0) rotate(-1deg)" }, "50%": { transform: "translateY(-14px) rotate(1deg)" } },
        drift: { "0%, 100%": { transform: "translate(0, 0) scale(1)" }, "50%": { transform: "translate(24px, -18px) scale(1.08)" } },
        pulseGlow: { "0%, 100%": { opacity: "0.55" }, "50%": { opacity: "1" } },
        shimmer: { from: { backgroundPosition: "200% 0" }, to: { backgroundPosition: "-200% 0" } },
        shake: { "0%, 100%": { transform: "translateX(0)" }, "20%, 60%": { transform: "translateX(-6px)" }, "40%, 80%": { transform: "translateX(6px)" } },
        pop: { "0%": { transform: "scale(0.6)", opacity: "0" }, "70%": { transform: "scale(1.08)" }, "100%": { transform: "scale(1)", opacity: "1" } },
      },
      animation: {
        fadeUp: "fadeUp 0.5s ease both",
        marquee: "marquee 32s linear infinite",
        float: "float 5s ease-in-out infinite",
        floatSlow: "floatSlow 7s ease-in-out infinite",
        drift: "drift 12s ease-in-out infinite",
        pulseGlow: "pulseGlow 3.5s ease-in-out infinite",
        shimmer: "shimmer 3s linear infinite",
        shake: "shake 0.45s ease-in-out",
        pop: "pop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) both",
      },
    },
  },
  plugins: [],
};
export default config;
