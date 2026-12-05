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
          900: "#172617",
          800: "#273F27",
          700: "#2F4C2F",
          600: "#375A37",
          500: "#467246",
          400: "#558B55",
          300: "#74AA74",
          200: "#8DB98D",
          100: "#9AC19A",
          50: "#CCE0CC",
        },
      },
    },
  },
  safelist: ["underline", "w-3"],
  plugins: [
    function ({ addBase, theme }) {
      function extractColorVars(colorObj, colorGroup = "") {
        return Object.keys(colorObj).reduce((vars, colorKey) => {
          const value = colorObj[colorKey];

          const newVars =
            typeof value === "string"
              ? { [`--color${colorGroup}-${colorKey}`]: value }
              : extractColorVars(value, `-${colorKey}`);

          return { ...vars, ...newVars };
        }, {});
      }

      addBase({
        ":root": extractColorVars(theme("colors")),
      });
    },
    require("@tailwindcss/container-queries"),
  ],
  darkMode: "class",
};
