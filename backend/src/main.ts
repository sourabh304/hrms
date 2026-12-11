import 'dotenv/config';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  app.enableShutdownHooks();

  const port = app.get(ConfigService).get<number>('port')!;
  await app.listen(port);
  Logger.log(`Segue HRMS API ready on http://localhost:${port}/api/v1  (docs: /api/docs)`, 'Bootstrap');
}
await bootstrap();
