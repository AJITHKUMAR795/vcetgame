/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/game/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        vcet: {
          blue: "#0A2540",
          navy: "#0d1b2a",
          gold: "#D4AF37",
          accent: "#2563EB",
          sky: "#38BDF8",
          emerald: "#10B981",
        },
      },
    },
  },
  plugins: [],
};
