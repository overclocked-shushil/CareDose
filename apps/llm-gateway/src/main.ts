import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PRODUCT_SAFETY_BOUNDARIES } from '@caredose/shared';
import { createGatewayApp } from './app';

function loadEnvDefaults(): void {
  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '../../.env'),
    path.resolve(process.cwd(), '../api/.env'),
  ];
  for (const filePath of candidates) {
    if (!existsSync(filePath)) continue;
    const raw = readFileSync(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
      const idx = trimmed.indexOf('=');
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim();
      if (key && process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  }
}

loadEnvDefaults();

const { app } = createGatewayApp();
const port = Number(process.env.LLM_GATEWAY_PORT ?? 4020);

const server = app.listen(port, () => {
  console.log(`[CareDose LLM Gateway] Running on http://127.0.0.1:${port}`);
  console.log(
    '[CareDose LLM Gateway] Safety boundary enforced:',
    PRODUCT_SAFETY_BOUNDARIES.nonClinicalScope,
  );
});

const shutdown = () => {
  server.close(() => {
    process.exit(0);
  });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

export { app };
