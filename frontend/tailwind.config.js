/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: '#0D0D1A',
        card: '#1A1A2E',
        accent: '#00F2FE', // Teal-like bold accent color
        primaryText: '#E2E8F0',
        secondaryText: '#64748B',
      },
    },
  },
  plugins: [],
}
