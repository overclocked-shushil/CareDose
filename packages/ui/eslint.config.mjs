import { createBaseConfig } from '@caredose/config/eslint';
import globals from 'globals';

export default [
  ...createBaseConfig(),
  {
    languageOptions: {
      globals: {
        ...globals.browser,
      },
    },
  },
];
