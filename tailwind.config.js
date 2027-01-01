/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{vue,js,ts,jsx,tsx}"],
  theme: {
    extend: {
      transitionProperty: {
        width: "width",
        height: "height",
      },
      colors: {
        theme: {
          950: "var(--mw-accent-950)",
          900: "var(--mw-accent-900)",
          800: "var(--mw-accent-800)",
          700: "var(--mw-accent-700)",
          600: "var(--mw-accent-600)",
          500: "var(--mw-accent-500)",
          400: "var(--mw-accent-400)",
          300: "var(--mw-accent-300)",
          200: "var(--mw-accent-200)",
          100: "var(--mw-accent-100)",
          50: "var(--mw-accent-50)",
        },
      },
    },
  },
  safelist: ["underline", "w-3"],
  plugins: [require("@tailwindcss/container-queries")],
  darkMode: "class",
};
