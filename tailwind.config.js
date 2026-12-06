export default {
  /** @type {import('tailwindcss').Config} */
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        sage: {
          50: '#FAFBF6',
          100: '#F3F6E8',
          200: '#E5E8CE', // Exact Pale Sage Ivory
          300: '#D5DCBC',
          400: '#9FB49C',
          500: '#789575', // Exact Muted Forest Sage
          600: '#5F7C5D',
          700: '#466044',
          800: '#31452F',
          900: '#20301F',
          950: '#142013',
        },
        'sage-ivory': '#E5E8CE',
        'forest-sage': '#789575',
        'deep-forest': '#111D12',
        'forest-primary': '#1D3B23',
        'forest-dark': '#111D12',
        'forest-muted': '#2D4530',
        'surface-card': '#FFFFFF',
        'surface-subtle': '#F4F7EA',
        'border-contrast': '#CBD6BA',
        brand: {
          50: '#FAFBF6',
          100: '#F3F6E8',
          200: '#E5E8CE',
          300: '#D5DCBC',
          400: '#9FB49C',
          500: '#789575',
          600: '#5F7C5D',
          700: '#466044',
          800: '#31452F',
          900: '#20301F',
          950: '#142013',
        },
        vital: {
          emerald: '#789575',
          teal: '#5F7C5D',
          cyan: '#9FB49C',
          indigo: '#20301F',
          violet: '#466044',
          amber: '#A18A4D',
          rose: '#964E4E',
        },
        obsidian: {
          950: '#142013',
          900: '#1C2B1B',
          850: '#243623',
          800: '#2D422C',
          750: '#385237',
          700: '#456344',
        },
        hospital: {
          50: '#FAFBF6',
          100: '#F3F6E8',
          200: '#E5E8CE', // Pale Sage Ivory
          300: '#D5DCBC',
          400: '#9FB49C',
          500: '#789575', // Muted Forest Sage
          600: '#5F7C5D',
          700: '#466044',
          800: '#31452F',
          900: '#20301F',
          950: '#142013',
        }
      },
      fontFamily: {
        display: ['"Be Vietnam Pro"', 'system-ui', '-apple-system', 'sans-serif'],
        sans: ['"Inter"', '"Be Vietnam Pro"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.65rem', { lineHeight: '0.875rem' }],
      },
      letterSpacing: {
        'display': '-0.025em',
        'body': '-0.011em',
      },
      lineHeight: {
        'display': '1.1',
      },
      borderRadius: {
        'card': '0.75rem',
        '4xl': '1.5rem',
      },
      boxShadow: {
        '2xs': '0 1px 1px rgba(16, 34, 31, 0.03)',
        'xs': '0 1px 2px rgba(16, 34, 31, 0.05)',
        'card': '0 1px 3px rgba(16, 34, 31, 0.04), 0 4px 12px -2px rgba(16, 34, 31, 0.05)',
        'card-hover': '0 8px 24px -4px rgba(16, 34, 31, 0.1), 0 2px 6px -2px rgba(16, 34, 31, 0.04)',
        'elevated': '0 8px 30px -4px rgba(16, 34, 31, 0.07), 0 2px 6px -2px rgba(16, 34, 31, 0.04)',
        'nav': '0 1px 3px 0 rgba(16, 34, 31, 0.04), 0 1px 2px -1px rgba(16, 34, 31, 0.04)',
        'modal': '0 24px 48px -12px rgba(16, 34, 31, 0.18), 0 8px 16px -8px rgba(16, 34, 31, 0.1)',
        'dropdown': '0 12px 28px -4px rgba(16, 34, 31, 0.12), 0 4px 8px -2px rgba(16, 34, 31, 0.06)',
        'input-focus': '0 0 0 3px rgba(57, 120, 107, 0.12)',
        'button': '0 1px 2px rgba(16, 34, 31, 0.06), 0 1px 3px rgba(16, 34, 31, 0.1)',
      },
      backdropBlur: {
        'xs': '2px',
        '2xl': '40px',
      },
      ringWidth: {
        '3': '3px',
      },
      spacing: {
        '0.2': '0.05rem',
        '15': '3.75rem',
        '18': '4.5rem',
        '22': '5.5rem',
        '26': '6.5rem',
        '84': '21rem',
        '88': '22rem',
      },
      transitionTimingFunction: {
        'glide': 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
      animation: {
        'pulse-subtle': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'ping-slow': 'ping 2.5s cubic-bezier(0, 0, 0.2, 1) infinite',
        'float': 'float 6s ease-in-out infinite',
        'glow': 'glow 2s ease-in-out infinite alternate',
        'shimmer': 'shimmer 2.5s linear infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        glow: {
          '0%': { boxShadow: '0 0 15px rgba(6, 182, 212, 0.3)' },
          '100%': { boxShadow: '0 0 30px rgba(6, 182, 212, 0.8), 0 0 50px rgba(99, 102, 241, 0.4)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        }
      }
    },
  },
  plugins: [],
}
