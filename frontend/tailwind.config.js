/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Primary healthcare palette: Deep Teal & Emerald
        brand: {
          50:  '#f0fdf8',
          100: '#dcfce9',
          200: '#bbf7d6',
          300: '#86efb8',
          400: '#34d399',
          500: '#10b981',
          600: '#0d7a5f',
          700: '#0b5e4a',
          800: '#084739',
          900: '#06372c',
          950: '#04241d',
        },
        forest: {
          50:  '#eef7f5',
          100: '#d4ebe6',
          200: '#a9d7ce',
          300: '#74bcaf',
          400: '#429a8d',
          500: '#237c70',
          600: '#186359',
          700: '#124e47',
          800: '#0c3b36',
          900: '#072b27',
          950: '#041d1a',
        },
        teal: {
          50:  '#f0fdfa',
          100: '#ccfbf1',
          200: '#99f6e4',
          300: '#5eead4',
          400: '#2dd4bf',
          500: '#14b8a6',
          600: '#0d9488',
          700: '#0f766e',
          800: '#115e59',
          900: '#134e4a',
          950: '#042f2e',
        },
        surface: {
          DEFAULT: '#f4f6f5',
          card:    '#ffffff',
          sidebar: '#06322b',
          sidebardark: '#04231e',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        card:      '0 1px 3px 0 rgba(6, 50, 43, 0.04), 0 4px 16px -2px rgba(6, 50, 43, 0.06)',
        'card-lg': '0 10px 30px -6px rgba(6, 50, 43, 0.12)',
        sidebar:   '4px 0 24px 0 rgba(4, 35, 30, 0.16)',
        glow:      '0 6px 18px -4px rgba(13, 122, 95, 0.35)',
        'glow-sm': '0 2px 10px -2px rgba(13, 122, 95, 0.25)',
      },
      backgroundImage: {
        'hero-gradient': 'linear-gradient(145deg, #06372c 0%, #0b5e4a 52%, #0d9488 100%)',
        'sidebar-gradient': 'linear-gradient(180deg, #06322b 0%, #04231e 100%)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
        '4xl': '2rem',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.4s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};
