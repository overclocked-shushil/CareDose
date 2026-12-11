import { NestFactory } from '@nestjs/core';
import { loadApiEnv } from './env';
import { AppModule } from './app.module';

async function bootstrap() {
  loadApiEnv();

  const app = await NestFactory.create(AppModule);

  const configuredOrigins = (process.env.CORS_ORIGIN ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const devDefaults =
    process.env.NODE_ENV === 'production'
      ? []
      : ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:3002'];

  const allowedOrigins = Array.from(new Set([...configuredOrigins, ...devDefaults]));

  app.setGlobalPrefix('api');
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
  });

  const port = Number(process.env.API_PORT ?? 3001);
  await app.listen(port);

  console.log(`[CareDose API] Running on http://localhost:${port}/api`);
  console.log('[CareDose API] Phase 1 scaffold — no database connection required');
}

bootstrap();
