/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        vela: {
          midnight: '#1E3A8A',
          deep: '#0F172A',
          navy: '#172554',
          teal: '#14B8A6',
          'teal-dark': '#0D9488',
          'teal-light': '#5EEAD4',
          slate: '#1E293B',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
      },
      boxShadow: {
        glass: '0 8px 32px rgba(15, 23, 42, 0.14)',
        'glass-dark': '0 8px 32px rgba(2, 6, 23, 0.45)',
      },
    },
  },
  plugins: [],
};
