/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    screens: {
      sm: '640px',
      md: '768px',
      lg: '1024px',
      xl: '1280px'
    },
    extend: {
      colors: {
        paper: 'var(--paper)',
        linen: 'var(--linen)',
        ink: 'var(--ink)',
        'ink-soft': 'var(--ink-soft)',
        clay: 'var(--clay)',
        moss: 'var(--moss)',
        ochre: 'var(--ochre)',
        dusk: 'var(--dusk)'
      },
      fontFamily: {
        display: ['"Fraunces"', 'Georgia', 'serif'],
        sans: ['"Source Sans 3"', 'system-ui', '-apple-system', 'sans-serif']
      },
      borderRadius: {
        glass: '24px'
      },
      boxShadow: {
        warm: '0 20px 60px rgba(60, 40, 20, 0.12)'
      }
    }
  },
  plugins: []
};
