/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          navy: "#142D4E",
          teal: "#18A999",
          canvas: "#F5F8FC",
        },
      },
      fontFamily: {
        sans: ["Manrope", "sans-serif"],
        display: ["Inter", "sans-serif"],
      },
      keyframes: {
        "hero-blob": {
          "0%, 100%": { transform: "translate3d(0, 0, 0) scale(1)" },
          "50%": { transform: "translate3d(104px, -82px, 0) scale(1.24)" },
        },
        "hero-blob-reverse": {
          "0%, 100%": { transform: "translate3d(0, 0, 0) scale(1)" },
          "50%": { transform: "translate3d(-112px, 88px, 0) scale(1.26)" },
        },
        "hero-ring": {
          "0%, 100%": { transform: "translate3d(0, 0, 0) rotate(0deg)" },
          "50%": { transform: "translate3d(-68px, 58px, 0) rotate(24deg)" },
        },
        "hero-ring-reverse": {
          "0%, 100%": { transform: "translate3d(0, 0, 0) rotate(0deg)" },
          "50%": { transform: "translate3d(74px, -62px, 0) rotate(-26deg)" },
        },
        "hero-pulse": {
          "0%, 100%": { opacity: "0.28", transform: "scale(0.62)" },
          "50%": { opacity: "0.92", transform: "scale(1.32)" },
        },
        "hero-orbit": {
          to: { transform: "rotate(360deg)" },
        },
        "hero-dot": {
          "0%, 100%": {
            opacity: "0.35",
            transform: "translateY(0) scale(0.85)",
          },
          "50%": {
            opacity: "0.95",
            transform: "translateY(-30px) scale(1.35)",
          },
        },
      },
      animation: {
        "hero-blob": "hero-blob 8s ease-in-out infinite",
        "hero-blob-reverse": "hero-blob-reverse 10s ease-in-out infinite",
        "hero-ring": "hero-ring 9s ease-in-out infinite",
        "hero-ring-reverse": "hero-ring-reverse 12s ease-in-out infinite",
        "hero-pulse": "hero-pulse 8s ease-in-out infinite",
        "hero-orbit": "hero-orbit 11s linear infinite",
        "hero-dot": "hero-dot 8s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
