import kitConfig from './playful-scholar-kit/tailwind.config.js'

/** @type {import('tailwindcss').Config} */
export default {
  presets: [kitConfig],
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "./FlashcardApp.jsx",
  ],
}
