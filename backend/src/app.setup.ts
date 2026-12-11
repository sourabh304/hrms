import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { Express } from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { ACCESS_COOKIE } from './modules/auth/auth.constants.js';
import { TypeOrmExceptionFilter } from './common/filters/typeorm-exception.filter.js';

/** Shared HTTP setup for the long-running server (main.ts) and the Vercel function (serverless.ts). */
export function configureApp(app: INestApplication) {
  const config = app.get(ConfigService);

  // Behind Vercel / a load balancer the client IP arrives in X-Forwarded-For.
  // Needed so rate limits apply per visitor rather than per proxy.
  if (config.get<boolean>('trustProxy')) {
    (app.getHttpAdapter().getInstance() as Express).set('trust proxy', true);
  }

  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({ origin: config.get<string[]>('corsOrigin'), credentials: true });
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );
  app.useGlobalFilters(new TypeOrmExceptionFilter());

  const swagger = new DocumentBuilder()
    .setTitle('Segue HRMS API')
    .setDescription('Enterprise Human Capital Management platform — REST API')
    .setVersion('1.0')
    .addBearerAuth()
    .addCookieAuth(ACCESS_COOKIE)
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swagger));
}
