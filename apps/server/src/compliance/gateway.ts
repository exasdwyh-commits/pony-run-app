import type {
  ComplianceStatus,
  EquippedSkin,
  GlobalPostcard,
  RegionCode,
  UserLocal,
} from '@pony-run/shared';
import type { ServerConfig } from '../config/env.js';
import type { PonyRepository } from '../db/repository.js';
import { hashUid } from '../db/seed.js';

export class ComplianceError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(code: string, message: string, statusCode = 428) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface RawPostcardSubmission {
  steps_count: number;
  image_url: string;
  caption_template_id: string;
  pony_skin_snapshot: EquippedSkin;
  is_kol_post?: boolean;
  squad_id?: string | null;
  // 以下敏感字段即使用户端误传也会被网关强制剥离，永不落入全球队列
  phone_hash?: string;
  wechat_openid?: string;
  lat?: number;
  lng?: number;
  weight?: number;
  heart_rate?: number;
}

/**
 * 强白名单跨境脱敏过滤器：
 * 仅允许昵称、城市名（无经纬度）、合规旗帜、小马纯外观快照、单日步数及过审图片进入全局网关表。
 */
export function sanitizePostcardForGateway(
  user: UserLocal,
  input: RawPostcardSubmission,
): Pick<
  GlobalPostcard,
  | 'author_uid_hash'
  | 'author_nickname'
  | 'region_code'
  | 'flag_code'
  | 'city_name'
  | 'pony_skin_snapshot'
  | 'steps_count'
  | 'image_url'
  | 'caption_template_id'
  | 'is_kol_post'
  | 'squad_id'
> {
  return {
    author_uid_hash: hashUid(user.user_id),
    author_nickname: user.nickname,
    region_code: user.region_code,
    flag_code: user.flag_code,
    city_name: user.city_name,
    pony_skin_snapshot: {
      coat: String(input.pony_skin_snapshot.coat),
      mane: String(input.pony_skin_snapshot.mane),
      saddle: String(input.pony_skin_snapshot.saddle),
      accessory: String(input.pony_skin_snapshot.accessory),
      background: String(input.pony_skin_snapshot.background),
    },
    steps_count: Math.max(0, Math.floor(input.steps_count)),
    image_url: input.image_url,
    caption_template_id: input.caption_template_id,
    is_kol_post: Boolean(input.is_kol_post),
    squad_id: input.squad_id ?? null,
  };
}

export function assertCrossBorderConsent(user: UserLocal, singleZoneMode: boolean): void {
  if (!singleZoneMode && !user.cross_border_consent_at) {
    throw new ComplianceError(
      'CONSENT_REQUIRED',
      '首次公开步数明信片至世界广场需阅读并单独同意《全球展示脱敏与跨境同步告知》',
      428,
    );
  }
}

export function isPostcardVisibleForViewer(
  postcard: GlobalPostcard,
  viewerRegion: RegionCode,
  singleZoneMode: boolean,
): boolean {
  if (singleZoneMode && postcard.region_code !== 'CN') {
    return false;
  }
  if (viewerRegion === 'CN') {
    // 国内广场强制「先审后显」
    return postcard.audit_status_cn === 'approved';
  }
  return postcard.audit_status_global === 'approved';
}

export async function buildComplianceStatus(
  repo: PonyRepository,
  config: ServerConfig,
): Promise<ComplianceStatus> {
  const gw = await repo.getGatewayConfig();
  const postcards = await repo.listPostcards();
  const pendingCnCount = postcards.filter((p) => p.audit_status_cn === 'pending').length;

  return {
    single_zone_mode: gw.single_zone_mode,
    annual_outbound_user_count: gw.annual_outbound_user_count,
    alert_threshold: config.annualOutboundAlertThreshold,
    hard_limit: config.annualOutboundHardLimit,
    near_threshold: gw.annual_outbound_user_count >= config.annualOutboundAlertThreshold,
    cn_database_isolated: true,
    global_gateway_enabled: !gw.single_zone_mode,
    pending_cn_audit_count: pendingCnCount,
  };
}
