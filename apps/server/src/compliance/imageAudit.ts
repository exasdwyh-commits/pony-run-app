import type { AuditStatus, RegionCode } from '@pony-run/shared';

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
