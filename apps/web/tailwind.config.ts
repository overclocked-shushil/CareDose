import type { Config } from 'tailwindcss';
import forms from '@tailwindcss/forms';
import { careDoseTailwindPreset } from '@caredose/ui/tailwind-preset';

const config: Config = {
  presets: [careDoseTailwindPreset as Config],
  content: ['./src/**/*.{ts,tsx}', '../../packages/ui/src/**/*.{ts,tsx}'],
  plugins: [forms],
};

export default config;
