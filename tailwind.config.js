/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        fox: {
          400: '#ff9d3d',
          500: '#ff7a00',
          600: '#e06300'
        }
      }
    }
  },
  plugins: []
}
