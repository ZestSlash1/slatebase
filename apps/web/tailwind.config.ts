import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
    '../../packages/ui/src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        canvas: {
          dark: '#0A0A0B',
          light: '#FAFAF9',
        },
        surface: {
          subtle: '#121214',
          card: '#16161A',
          elevated: '#1C1C21',
          overlay: '#22222A',
        },
        border: {
          hairline: 'rgba(255, 255, 255, 0.08)',
          subtle: 'rgba(255, 255, 255, 0.12)',
          hover: 'rgba(255, 255, 255, 0.20)',
        },
        slate: {
          teal: {
            DEFAULT: '#0EA5A0',
            hover: '#0D9488',
            subtle: 'rgba(14, 165, 160, 0.15)',
            glow: 'rgba(14, 165, 160, 0.35)',
          },
        },
      },
      fontFamily: {
        sans: ['var(--font-geist-sans)', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['var(--font-geist-mono)', 'SFMono-Regular', 'Consolas', 'monospace'],
      },
      keyframes: {
        shimmer: {
          '100%': {
            transform: 'translateX(100%)',
          },
        },
        pulseGlow: {
          '0%, 100%': { opacity: '0.4', transform: 'scale(1)' },
          '50%': { opacity: '0.8', transform: 'scale(1.05)' },
        },
      },
      animation: {
        shimmer: 'shimmer 1.8s infinite',
        pulseGlow: 'pulseGlow 4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;
