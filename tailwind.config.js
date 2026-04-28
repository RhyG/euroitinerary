/** @type {import('tailwindcss').Config} */
export default {
  content: ["./src/client/**/*.{ts,tsx,html}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        accent: {
          DEFAULT: "#0369a1",
          hover: "#0284c7",
          muted: "#bae6fd",
        },
        shore: {
          DEFAULT: "#faf6ec",
          deep: "#f3ecd8",
        },
        terracotta: {
          DEFAULT: "#c2410c",
        },
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          "Inter",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};
