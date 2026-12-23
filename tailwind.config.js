/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#2F6B45',
        secondary: '#FFF9ED',
        accent: '#F4A340',
        bg: '#FAF8F1',
        text: '#183D2B'
      },
      fontFamily: {
        display: ['Poppins', 'sans-serif'],
        body: ['DM Sans', 'sans-serif']
      }
    }
  },
  plugins: [require('tailwindcss')]
};
