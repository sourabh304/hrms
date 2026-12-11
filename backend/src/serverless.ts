/**
 * Vercel entry point. `api/index.js` re-exports this handler; vercel.json routes every
 * path to it. The Nest app is created once per function instance and reused across
 * requests, so only a cold start pays the boot cost.
 */
import 'dotenv/config';
// TypeORM loads its driver by name at runtime, which Vercel's file tracer cannot see.
// Importing it here makes sure the pg package is bundled into the function.
import 'pg';
import { NestFactory } from '@nestjs/core';
import type { Express, Request, Response } from 'express';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';

let server: Promise<Express> | undefined;

async function createServer(): Promise<Express> {
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log'],
    abortOnError: false, // throw instead of exiting the process, so the handler can report it
  });
  configureApp(app);
  await app.init();
  return app.getHttpAdapter().getInstance() as Express;
}

export default async function handler(req: Request, res: Response) {
  server ??= createServer().catch((err) => {
    server = undefined; // let the next request retry a failed boot
    throw err;
  });
  let app: Express;
  try {
    app = await server;
  } catch (err) {
    // Without this, Vercel shows only FUNCTION_INVOCATION_FAILED. The reason is in the
    // function logs too; returning it here makes a bad env var or missing table obvious.
    const message = err instanceof Error ? err.message : String(err);
    console.error('API failed to start:', err);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ status: 'error', error: 'API failed to start', detail: message }));
    return;
  }
  app(req, res);
}
