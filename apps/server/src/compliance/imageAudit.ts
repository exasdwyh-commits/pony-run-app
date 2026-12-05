import type { AuditStatus, RegionCode } from '@pony-run/shared';
import type { ServerConfig } from '../config/env.js';

export interface ImageAuditResult {
  audit_status_cn: AuditStatus;
  audit_status_global: AuditStatus;
  reason?: string;
}

export interface ImageModerationProvider {
  auditPostcardImage(
    imageUrl: string,
    authorRegion: RegionCode,
  ): Promise<ImageAuditResult>;
}

/**
 * 本地确定性机审 + OCR 模拟实现（生产环境可替换为阿里云内容安全 / 腾讯云天御）：
 * - 包含 UNSAFE / VIOLATION 标记时直接拦截 rejected；
 * - 国内明信片图片过本地快速机审即 approved；
 * - 海外来稿默认先标记 audit_status_cn = 'pending'，确保国内广场严格遵守「先审后显」。
 */
export class DeterministicImageModeration implements ImageModerationProvider {
  async auditPostcardImage(
    imageUrl: string,
    authorRegion: RegionCode,
  ): Promise<ImageAuditResult> {
    const upper = imageUrl.toUpperCase();
    if (upper.includes('UNSAFE') || upper.includes('VIOLATION')) {
      return {
        audit_status_cn: 'rejected',
        audit_status_global: 'rejected',
        reason: '触发内容安全与合规机审拦截',
      };
    }

    if (authorRegion === 'GLOBAL') {
      return {
        audit_status_cn: 'pending',
        audit_status_global: 'approved',
        reason: '海外明信片进入国内广场需经过国内云端二次机审与 OCR 复核（先审后显）',
      };
    }

    return {
      audit_status_cn: 'approved',
      audit_status_global: 'approved',
    };
  }
}

/**
 * 生产级云端图片安全与 OCR 机审 Webhook 适配器：
 * - POST { imageUrl, authorRegion } 至企业云端内容安全网关（如阿里云绿网/腾讯云天御代理）；
 * - 若机审超时或异常，按「先审后显」原则保守返回 pending，不直接放行违规图。
 */
export class CloudImageModeration implements ImageModerationProvider {
  constructor(
    private readonly webhookUrl: string,
    private readonly apiKey: string | null = null,
    private readonly timeoutMs = 4500,
  ) {}

  async auditPostcardImage(
    imageUrl: string,
    authorRegion: RegionCode,
  ): Promise<ImageAuditResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await fetch(this.webhookUrl, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(this.apiKey ? { authorization: `Bearer ${this.apiKey}` } : {}),
        },
        body: JSON.stringify({ imageUrl, authorRegion }),
        signal: controller.signal,
      });

      if (!res.ok) {
        return {
          audit_status_cn: 'pending',
          audit_status_global: authorRegion === 'GLOBAL' ? 'approved' : 'pending',
          reason: `云端机审服务暂不可用 (${res.status})，已转入人工复核队列`,
        };
      }

      const data = (await res.json()) as Partial<ImageAuditResult>;
      return {
        audit_status_cn: data.audit_status_cn ?? (authorRegion === 'GLOBAL' ? 'pending' : 'approved'),
        audit_status_global: data.audit_status_global ?? 'approved',
        reason: data.reason,
      };
    } catch {
      return {
        audit_status_cn: 'pending',
        audit_status_global: authorRegion === 'GLOBAL' ? 'approved' : 'pending',
        reason: '云端机审请求超时，已按先审后显原则转入待审队列',
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

export function createImageModerationProvider(config: ServerConfig): ImageModerationProvider {
  if (config.imageAuditWebhookUrl) {
    return new CloudImageModeration(config.imageAuditWebhookUrl, config.imageAuditApiKey);
  }
  return new DeterministicImageModeration();
}
