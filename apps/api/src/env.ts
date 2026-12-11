import * as fs from 'node:fs';
import * as path from 'node:path';

/**
 * Loads `apps/api/.env` first and falls back to the monorepo root `.env`
 * without overwriting environment variables already provided by the shell,
 * host, or a higher-priority `.env` file.
 */
export function loadApiEnv(): void {
  const candidates = [
    path.resolve(__dirname, '../.env'),
    path.resolve(__dirname, '../../../.env'),
  ];

  for (const envPath of candidates) {
    if (!fs.existsSync(envPath)) continue;

    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!match) continue;
      const key = match[1];
      if (process.env[key] !== undefined && process.env[key] !== '') continue;

      let value = match[2].trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (value === '' && process.env[key] !== undefined) continue;
      process.env[key] = value;
    }
  }
}
