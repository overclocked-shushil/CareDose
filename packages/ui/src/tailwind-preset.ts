import type { Config } from 'tailwindcss';

export const careDoseTailwindPreset: Partial<Config> = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: 'var(--cd-primary)',
        'on-primary': 'var(--cd-on-primary)',
        'primary-container': 'var(--cd-primary-container)',
        'on-primary-container': 'var(--cd-on-primary-container)',

        secondary: 'var(--cd-secondary)',
        'on-secondary': 'var(--cd-on-secondary)',
        'secondary-container': 'var(--cd-secondary-container)',
        'on-secondary-container': 'var(--cd-on-secondary-container)',

        tertiary: 'var(--cd-tertiary)',
        'on-tertiary': 'var(--cd-on-tertiary)',
        'tertiary-container': 'var(--cd-tertiary-container)',
        'on-tertiary-container': 'var(--cd-on-tertiary-container)',

        error: 'var(--cd-error)',
        'on-error': 'var(--cd-on-error)',
        'error-container': 'var(--cd-error-container)',
        'on-error-container': 'var(--cd-on-error-container)',

        background: 'var(--cd-background)',
        'on-background': 'var(--cd-on-background)',

        surface: 'var(--cd-surface)',
        'surface-dim': 'var(--cd-surface-dim)',
        'surface-bright': 'var(--cd-surface-bright)',
        'surface-container-lowest': 'var(--cd-surface-container-lowest)',
        'surface-container-low': 'var(--cd-surface-container-low)',
        'surface-container': 'var(--cd-surface-container)',
        'surface-container-high': 'var(--cd-surface-container-high)',
        'surface-container-highest': 'var(--cd-surface-container-highest)',
        'on-surface': 'var(--cd-on-surface)',
        'surface-variant': 'var(--cd-surface-variant)',
        'on-surface-variant': 'var(--cd-on-surface-variant)',

        outline: 'var(--cd-outline)',
        'outline-variant': 'var(--cd-outline-variant)',

        'inverse-surface': 'var(--cd-inverse-surface)',
        'inverse-on-surface': 'var(--cd-inverse-on-surface)',
        'inverse-primary': 'var(--cd-inverse-primary)',

        success: 'var(--cd-success)',
        'on-success': 'var(--cd-on-success)',
        'success-container': 'var(--cd-success-container)',
        'on-success-container': 'var(--cd-on-success-container)',

        warning: 'var(--cd-warning)',
        'on-warning': 'var(--cd-on-warning)',
        'warning-container': 'var(--cd-warning-container)',
        'on-warning-container': 'var(--cd-on-warning-container)',
      },
      borderRadius: {
        sm: '6px',
        DEFAULT: '10px',
        md: '12px',
        lg: '16px',
        xl: '20px',
        full: '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '12px',
        'gutter-lg': '16px',
        'gutter-xl': '24px',
        section: '32px',
        'page-margin': '20px',
      },
      fontFamily: {
        display: ['var(--font-instrument-sans)', '"Instrument Sans"', 'system-ui', 'sans-serif'],
        headline: ['var(--font-instrument-sans)', '"Instrument Sans"', 'system-ui', 'sans-serif'],
        title: ['var(--font-instrument-sans)', '"Instrument Sans"', 'system-ui', 'sans-serif'],
        body: ['var(--font-alata)', '"Alata"', 'system-ui', 'sans-serif'],
        label: ['var(--font-instrument-sans)', '"Instrument Sans"', 'system-ui', 'sans-serif'],
        mono: ['var(--font-source-code-pro)', '"Source Code Pro"', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        'display-lg': ['40px', { lineHeight: '48px', letterSpacing: '-0.5px', fontWeight: '700' }],
        'display-lg-mobile': [
          '30px',
          { lineHeight: '38px', letterSpacing: '-0.25px', fontWeight: '700' },
        ],
        'headline-lg': [
          '34px',
          { lineHeight: '42px', letterSpacing: '-0.25px', fontWeight: '600' },
        ],
        'headline-lg-mobile': [
          '26px',
          { lineHeight: '34px', letterSpacing: '-0.2px', fontWeight: '600' },
        ],
        'headline-md': [
          '24px',
          { lineHeight: '32px', letterSpacing: '-0.15px', fontWeight: '600' },
        ],
        'title-lg': ['20px', { lineHeight: '28px', letterSpacing: '0px', fontWeight: '600' }],
        'title-md': ['18px', { lineHeight: '26px', letterSpacing: '0px', fontWeight: '600' }],
        'body-lg': ['18px', { lineHeight: '28px', letterSpacing: '0px', fontWeight: '400' }],
        'body-md': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '400' }],
        'body-sm': ['14px', { lineHeight: '20px', letterSpacing: '0.1px', fontWeight: '400' }],
        'label-lg': ['16px', { lineHeight: '22px', letterSpacing: '0.1px', fontWeight: '600' }],
        'label-md': ['14px', { lineHeight: '20px', letterSpacing: '0.15px', fontWeight: '600' }],
        'label-sm': ['12px', { lineHeight: '16px', letterSpacing: '0.25px', fontWeight: '600' }],
        'mono-md': ['15px', { lineHeight: '22px', letterSpacing: '0px', fontWeight: '500' }],
      },
      transitionDuration: {
        'state-change': '120ms',
        'surface-enter': '240ms',
        'surface-exit': '160ms',
      },
      transitionDelay: {
        'state-change': '0ms',
        'surface-enter': '0ms',
        'surface-exit': '0ms',
      },
      transitionTimingFunction: {
        'state-change': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
      maxWidth: {
        workspace: '1360px',
      },
    },
  },
};

export default careDoseTailwindPreset;
