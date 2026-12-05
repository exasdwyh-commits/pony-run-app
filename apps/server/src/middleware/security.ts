import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { ServerConfig } from '../config/env.js';
import { AppError } from '../utils/errors.js';

interface TokenPayload {
  uid: string;
  iat: number;
  exp: number;
}

const DEFAULT_TOKEN_TTL_SEC = 7 * 24 * 60 * 60; // 7 天

export function signSessionToken(
  userId: string,
  secret: string,
  ttlSec = DEFAULT_TOKEN_TTL_SEC,
): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: TokenPayload = {
    uid: userId,
    iat: now,
    exp: now + ttlSec,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string, secret: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expected = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.uid || typeof parsed.exp !== 'number') return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed.uid;
  } catch {
    return null;
  }
}

export function resolveRequestUserId(req: Request, sessionSecret: string): string {
  const authHeader = req.header('authorization');
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    const uid = verifySessionToken(token, sessionSecret);
    if (uid) return uid;
    throw new AppError('INVALID_TOKEN', '登录凭证无效或已过期，请重新登录', 401);
  }

  const demoHeader = req.header('x-user-id');
  return demoHeader && demoHeader.trim() ? demoHeader.trim() : 'u_cn_mom_01';
}

export function createAdminGuard(config: ServerConfig) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!config.adminApiKey) {
      // 未配置 ADMIN_API_KEY 时处于本地演示模式，直接放行
      next();
      return;
    }
    const provided = req.header('x-admin-key')?.trim() ?? '';
    const a = Buffer.from(provided);
    const b = Buffer.from(config.adminApiKey);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      next(new AppError('ADMIN_AUTH_REQUIRED', '缺少或无效的管理员密钥 (x-admin-key)', 401));
      return;
    }
    next();
  };
}

export function createRateLimiter(config: ServerConfig) {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  const windowMs = 60_000;
  const maxPerMin = Math.max(10, config.rateLimitMaxPerMin);

  return (req: Request, res: Response, next: NextFunction) => {
    if (config.isTest || req.path === '/api/health') {
      next();
      return;
    }

    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const existing = buckets.get(ip);

    if (!existing || existing.resetAt <= now) {
      buckets.set(ip, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    existing.count += 1;
    if (existing.count > maxPerMin) {
      res.setHeader('Retry-After', String(Math.ceil((existing.resetAt - now) / 1000)));
      next(new AppError('RATE_LIMIT_EXCEEDED', '请求过于频繁，请稍后再试', 429));
      return;
    }
    next();
  };
}
