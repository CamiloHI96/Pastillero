/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class', // Modo oscuro manual y configurable por clase .dark
  theme: {
    extend: {
      height: {
        '13': '3.25rem',
        '14': '3.5rem',
        '15': '3.75rem',
      },
      minHeight: {
        '13': '3.25rem',
        '14': '3.5rem',
      }
    },
  },
  plugins: [],
}
