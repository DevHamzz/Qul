import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
  // Behind a reverse proxy/load balancer, rate limits must key on the real client IP.
  if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
  // Larger than Express's 100kb default so a first sync of a long history fits in a 500-row batch.
  app.useBodyParser('json', { limit: '2mb' });
  app.useBodyParser('urlencoded', { extended: false, limit: '100kb' });
  app.use(helmet());
  // whitelist strips unknown fields; forbidNonWhitelisted rejects them (input validation).
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
