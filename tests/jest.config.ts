import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  rootDir: '.',
  testMatch: ['<rootDir>/integration/**/*.spec.ts'],
  moduleNameMapper: {
    '^@caredose/shared$': '<rootDir>/../packages/shared/src/index.ts',
  },
  transform: {
    '^.+\\.ts$': [
      'ts-jest',
      {
        tsconfig: {
          esModuleInterop: true,
          strict: true,
          baseUrl: '.',
          paths: {
            '@caredose/shared': ['../packages/shared/src/index.ts'],
          },
        },
      },
    ],
  },
  passWithNoTests: true,
};

export default config;
