import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#EC4899",
          deep: "#DB2777",
          hover: "#BE185D",
          soft: "#FCE7F3",
          light: "#FDF2F8",
          border: "#EBD4E1",
        },
        surface: {
          DEFAULT: "#FFFFFF",
          canvas: "#FCF9FB",
          tint: "#FAF5F8",
          subtle: "#F7F1F4",
        },
        ink: {
          DEFAULT: "#18181B",
          secondary: "#52525B",
          muted: "#71717A",
        },
        status: {
          success: "#16A34A",
          warning: "#D97706",
          error: "#DC2626",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "-apple-system", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(24, 24, 27, 0.03), 0 0 0 1px rgba(235, 212, 225, 0.08)",
        elevated: "0 10px 30px rgba(24, 24, 27, 0.08), 0 2px 6px rgba(24, 24, 27, 0.04)",
      },
      borderRadius: {
        xl: "0.75rem",
      },
    },
  },
  plugins: [],
};

export default config;
