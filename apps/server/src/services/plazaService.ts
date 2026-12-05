import {
  isValidStickerId,
  type GlobalPostcard,
  type PlazaFeedTab,
  type RegionCode,
  type RelationType,
} from '@pony-run/shared';
import {
  assertCrossBorderConsent,
  isPostcardVisibleForViewer,
  sanitizePostcardForGateway,
  type RawPostcardSubmission,
} from '../compliance/gateway.js';
import type { ImageModerationProvider } from '../compliance/imageAudit.js';
import type { PonyRepository } from '../db/repository.js';
import { hashUid } from '../db/seed.js';
import { AppError } from '../utils/errors.js';

export class PlazaService {
  constructor(
    private readonly repo: PonyRepository,
    private readonly moderator: ImageModerationProvider,
  ) {}

  async getFeed(userId: string, tab: PlazaFeedTab, viewerRegion: RegionCode = 'CN') {
    const user = await this.repo.getUserById(userId);
    if (!user) throw new AppError('USER_NOT_FOUND', '用户不存在', 404);

    const gw = await this.repo.getGatewayConfig();
    const allPostcards = await this.repo.listPostcards();
    const relations = await this.repo.listRelationsByUser(userId);

    const buddyHashes = new Set(
      relations
        .filter((r) => r.relation_type === 'buddy' || r.relation_type === 'follow')
        .map((r) => r.target_uid_hash),
    );
    const myHash = hashUid(userId);

    const visible = allPostcards.filter((pc) =>
      isPostcardVisibleForViewer(pc, viewerRegion, gw.single_zone_mode),
    );

    let filtered = visible;
    if (tab === 'city') {
      filtered = visible.filter((pc) => pc.city_name === user.city_name);
    } else if (tab === 'buddy') {
      filtered = visible.filter(
        (pc) => pc.author_uid_hash === myHash || buddyHashes.has(pc.author_uid_hash),
      );
    } else if (tab === 'kol') {
      filtered = visible.filter(
        (pc) =>
          pc.is_kol_post ||
          (user.inviter_kol_id !== null && pc.squad_id === user.inviter_kol_id),
      );
    }

    return {
      tab,
      singleZoneMode: gw.single_zone_mode,
      viewerRegion,
      followedHashes: [...buddyHashes],
      items: filtered,
    };
  }

  async createPostcard(userId: string, input: RawPostcardSubmission) {
    const user = await this.repo.getUserById(userId);
    if (!user) throw new AppError('USER_NOT_FOUND', '用户不存在', 404);

    const gw = await this.repo.getGatewayConfig();
    assertCrossBorderConsent(user, gw.single_zone_mode);

    const audit = await this.moderator.auditPostcardImage(input.image_url, user.region_code);
    if (audit.audit_status_global === 'rejected' || audit.audit_status_cn === 'rejected') {
      throw new AppError('IMAGE_MODERATION_REJECTED', audit.reason ?? '图片未通过安全机审', 400);
    }

    // 严格通过强白名单网关过滤任何潜在 PII（手机号/OpenID/GPS/体重/心率）
    const sanitized = sanitizePostcardForGateway(user, input);

    const postcard: GlobalPostcard = {
      postcard_id: `pc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ...sanitized,
      audit_status_cn: audit.audit_status_cn,
      audit_status_global: audit.audit_status_global,
      sticker_counts_json: {},
      grass_count: 0,
      created_at: new Date().toISOString(),
    };

    await this.repo.savePostcard(postcard);
    if (!gw.single_zone_mode) {
      await this.repo.recordOutboundExporter(sanitized.author_uid_hash, user.region_code);
    }

    return {
      postcard,
      auditNotice: audit.reason ?? '已通过安全机审并同步至广场',
    };
  }

  async sendSticker(postcardId: string, stickerId: string) {
    if (!isValidStickerId(stickerId)) {
      throw new AppError(
        'INVALID_STICKER_ID',
        '世界广场严禁发送自由文本，仅支持 16 条预设多语言贴纸 ID (s01–s16)',
        400,
      );
    }

    const pc = await this.repo.getPostcardById(postcardId);
    if (!pc) throw new AppError('POSTCARD_NOT_FOUND', '明信片不存在', 404);

    pc.sticker_counts_json[stickerId] = (pc.sticker_counts_json[stickerId] ?? 0) + 1;
    await this.repo.savePostcard(pc);
    return { postcard: pc };
  }

  async sendGrass(senderUserId: string, postcardId: string) {
    const sender = await this.repo.getUserById(senderUserId);
    if (!sender) throw new AppError('USER_NOT_FOUND', '用户不存在', 404);

    const pc = await this.repo.getPostcardById(postcardId);
    if (!pc) throw new AppError('POSTCARD_NOT_FOUND', '明信片不存在', 404);

    pc.grass_count += 1;
    await this.repo.savePostcard(pc);

    // 若对方在本区有小马档案则同步加1把免费草料
    const allUsers = await this.repo.getAllUsers();
    const targetUser = allUsers.find((u) => hashUid(u.user_id) === pc.author_uid_hash);
    if (targetUser) {
      const targetPony = await this.repo.getPonyByUserId(targetUser.user_id);
      if (targetPony) {
        targetPony.hay_count += 1;
        await this.repo.savePony(targetPony);
      }
    }

    return {
      postcard: pc,
      lightNotice: `来自 ${sender.city_name} 的 ${sender.nickname} 给 ${pc.author_nickname} 的小马送去一把新鲜草料 🌿`,
    };
  }

  async addRelation(
    userId: string,
    targetUidHash: string,
    relationType: RelationType,
    squadId: string | null = null,
  ) {
    const existingList = await this.repo.listRelationsByUser(userId);
    const existing = existingList.find(
      (r) =>
        r.target_uid_hash === targetUidHash &&
        r.relation_type === relationType &&
        (r.squad_id ?? null) === (squadId ?? null),
    );
    if (existing) {
      return { relation: existing, alreadyExists: true };
    }

    const relation = {
      relation_id: `rel_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      user_id: userId,
      target_uid_hash: targetUidHash,
      relation_type: relationType,
      squad_id: squadId,
      created_at: new Date().toISOString(),
    };
    await this.repo.saveRelation(relation);
    return { relation, alreadyExists: false };
  }

  async approvePostcardForCn(postcardId: string) {
    const pc = await this.repo.getPostcardById(postcardId);
    if (!pc) throw new AppError('POSTCARD_NOT_FOUND', '明信片不存在', 404);
    pc.audit_status_cn = 'approved';
    await this.repo.savePostcard(pc);
    return { postcard: pc };
  }
}
