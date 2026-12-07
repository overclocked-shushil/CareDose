import { NestFactory } from '@nestjs/core';
import { loadApiEnv } from './env';
import { AppModule } from './app.module';

async function bootstrap() {
  loadApiEnv();

  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api');
  app.enableCors({
    // Phase 1: allow local dev origins only
    origin: process.env.CORS_ORIGIN ?? 'http://localhost:3000',
    credentials: true,
  });

  const port = Number(process.env.API_PORT ?? 3001);
  await app.listen(port);

  console.log(`[CareDose API] Running on http://localhost:${port}/api`);
  console.log('[CareDose API] Phase 1 scaffold — no database connection required');
}

bootstrap();
