import { NestFactory } from '@nestjs/core';
import { ValidationPipe, RequestMethod } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { ExecutionErrorFilter } from './logging/execution-error.filter';
import { staticAuthMiddleware } from './auth/static-auth.middleware';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);

  app.useBodyParser('json', { limit: '2mb' });
  app.useBodyParser('urlencoded', { limit: '2mb', extended: true });
  app.use(cookieParser());
  app.use(
    staticAuthMiddleware(
      app.get(JwtService),
      config.getOrThrow<string>('JWT_SECRET'),
    ),
  );

  app.useGlobalFilters(new ExecutionErrorFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  /* Varios origins separados por coma, ej. http://localhost:5173,http://192.168.1.149:5173 */
  const corsOrigins = String(config.getOrThrow<string>('CORS_ORIGIN'))
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  app.enableCors({
    origin: corsOrigins.length <= 1 ? corsOrigins[0] : corsOrigins,
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
  });

  app.setGlobalPrefix('api/v1', {
    exclude: [
      { path: 'health', method: RequestMethod.GET },
      { path: 'health/db', method: RequestMethod.GET },
    ],
  });

  const port = config.get<number>('PORT') ?? 3001;
  /* 0.0.0.0: accesible por IP de LAN, no solo localhost */
  await app.listen(port, '0.0.0.0');
}
void bootstrap();
