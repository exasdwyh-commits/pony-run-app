import dotenv from 'dotenv';
import { ANNUAL_OUTBOUND_ALERT_DEFAULT, ANNUAL_OUTBOUND_HARD_LIMIT_DEFAULT } from '@pony-run/shared';

dotenv.config();

export interface ServerConfig {
  port: number;
  storageMode: 'local' | 'postgres';
  regionCode: 'CN' | 'GLOBAL';
  singleZoneModeDefault: boolean;
  annualOutboundAlertThreshold: number;
  annualOutboundHardLimit: number;
  cnDatabaseUrl: string;
  globalDatabaseUrl: string;
  redisUrl: string;
  wechatAppId: string | null;
  wechatAppSecret: string | null;
  wechatMallAppId: string;
  imageAuditWebhookUrl: string | null;
  imageAuditApiKey: string | null;
  adminApiKey: string | null;
  sessionSecret: string;
  rateLimitMaxPerMin: number;
  isTest: boolean;
}

export function loadConfig(): ServerConfig {
  const wechatAppId = process.env.WECHAT_APP_ID?.trim() || null;
  const wechatAppSecret = process.env.WECHAT_APP_SECRET?.trim() || null;
  const imageAuditWebhookUrl = process.env.IMAGE_AUDIT_WEBHOOK_URL?.trim() || null;
  const imageAuditApiKey = process.env.IMAGE_AUDIT_API_KEY?.trim() || null;
  const adminApiKey = process.env.ADMIN_API_KEY?.trim() || null;

  return {
    port: Number(process.env.PORT ?? 3001),
    storageMode: process.env.STORAGE_MODE === 'postgres' ? 'postgres' : 'local',
    regionCode: process.env.REGION_CODE === 'GLOBAL' ? 'GLOBAL' : 'CN',
    singleZoneModeDefault: process.env.SINGLE_ZONE_MODE === 'true',
    annualOutboundAlertThreshold: Number(
      process.env.ANNUAL_OUTBOUND_ALERT_THRESHOLD ?? ANNUAL_OUTBOUND_ALERT_DEFAULT,
    ),
    annualOutboundHardLimit: Number(
      process.env.ANNUAL_OUTBOUND_HARD_LIMIT ?? ANNUAL_OUTBOUND_HARD_LIMIT_DEFAULT,
    ),
    cnDatabaseUrl:
      process.env.CN_DATABASE_URL ?? 'postgres://pony_cn:pony_cn_pass@localhost:5432/pony_run_cn',
    globalDatabaseUrl:
      process.env.GLOBAL_DATABASE_URL ??
      'postgres://pony_global:pony_global_pass@localhost:5433/pony_run_global',
    redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
    wechatAppId,
    wechatAppSecret,
    wechatMallAppId: process.env.WECHAT_MALL_APP_ID?.trim() || 'wx_pony_wellness_mall_01',
    imageAuditWebhookUrl,
    imageAuditApiKey,
    adminApiKey,
    sessionSecret: process.env.SESSION_SECRET?.trim() || 'pony_run_dev_session_secret_change_me',
    rateLimitMaxPerMin: Number(process.env.RATE_LIMIT_MAX_PER_MIN ?? 120),
    isTest: process.env.NODE_ENV === 'test' || process.env.VITEST === 'true',
  };
}
