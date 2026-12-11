import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';

/**
 * Small in-memory rate limiter (fixed window per client IP and route).
 * Replaces @nestjs/throttler, which is CommonJS and cannot load the ESM-only Nest 12
 * packages on runtimes without require(esm), such as Vercel's.
 * Limits are per server instance, like the throttler's default in-memory storage.
 */
export interface RateLimit {
  limit: number;
  ttl: number; // window length in ms
}

const DEFAULT: RateLimit = { limit: 300, ttl: 60_000 };
const RATE_LIMIT_KEY = 'rate-limit';

/** Override the default limit for a route, e.g. `@Throttle({ limit: 10, ttl: 60_000 })`. */
export const Throttle = (limit: RateLimit) => SetMetadata(RATE_LIMIT_KEY, limit);

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly hits = new Map<string, { count: number; resetAt: number }>();
  private lastSweep = Date.now();

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;
    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();
    const { limit, ttl } =
      this.reflector.getAllAndOverride<RateLimit>(RATE_LIMIT_KEY, [context.getHandler(), context.getClass()]) ?? DEFAULT;

    const now = Date.now();
    this.sweep(now);
    const key = `${req.ip ?? 'unknown'}:${context.getClass().name}.${context.getHandler().name}`;
    let entry = this.hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + ttl };
      this.hits.set(key, entry);
    }
    entry.count += 1;

    const resetSeconds = Math.ceil((entry.resetAt - now) / 1000);
    res.setHeader('X-RateLimit-Limit', String(limit));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, limit - entry.count)));
    res.setHeader('X-RateLimit-Reset', String(resetSeconds));
    if (entry.count > limit) {
      res.setHeader('Retry-After', String(resetSeconds));
      throw new HttpException('Too many requests. Please wait a moment and try again.', HttpStatus.TOO_MANY_REQUESTS);
    }
    return true;
  }

  /** Drop expired windows now and then so the map does not grow without bound. */
  private sweep(now: number) {
    if (now - this.lastSweep < 60_000) return;
    this.lastSweep = now;
    for (const [k, v] of this.hits) if (v.resetAt <= now) this.hits.delete(k);
  }
}
