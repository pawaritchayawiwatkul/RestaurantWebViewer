import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#172033",
        muted: "#667085",
        line: "#d9e0ea",
        brand: "#0f766e",
        accent: "#b45309",
      },
      boxShadow: {
        panel: "0 14px 40px rgba(23, 32, 51, 0.12)",
      },
    },
  },
  plugins: [],
} satisfies Config;
