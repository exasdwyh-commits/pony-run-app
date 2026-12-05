import {
  KOC_DEFAULTS,
  THEME_BADGES,
  type KocDashboardData,
  type KolAttribution,
} from '@pony-run/shared';
import type { PonyRepository } from '../db/repository.js';
import { hashUid } from '../db/seed.js';
import { AppError, toPublicUserProfile } from '../utils/errors.js';

export class SpaceService {
  constructor(private readonly repo: PonyRepository) {}

  async getSpaceProfile(userId: string) {
    const user = await this.repo.getUserById(userId);
    const pony = await this.repo.getPonyByUserId(userId);
    if (!user || !pony) throw new AppError('USER_NOT_FOUND', '用户不存在', 404);

    const myHash = hashUid(userId);
    const allPostcards = await this.repo.listPostcards();
    const myPostcards = allPostcards.filter((pc) => pc.author_uid_hash === myHash);
    const pointsLedger = await this.repo.listPointsLedger(userId);
    const badges = THEME_BADGES.map((b) => ({
      ...b,
      unlocked: pony.showcase_badge_ids.includes(b.badge_id),
    }));

    const boundKol = user.inviter_kol_id
      ? await this.repo.getKolById(user.inviter_kol_id)
      : null;

    return {
      user: toPublicUserProfile(user),
      pony,
      badges,
      myPostcards,
      pointsLedger,
      boundSquad: boundKol
        ? {
            kol_id: boundKol.kol_id,
            squad_name: boundKol.squad_name,
            invite_code: boundKol.invite_code,
          }
        : null,
    };
  }

  private computeTierBonus(monthlyGmvRmb: number) {
    let bestRate = 0;
    for (const tier of KOC_DEFAULTS.tierRebates) {
      if (monthlyGmvRmb >= tier.minMonthlyGmvRmb) {
        bestRate = tier.bonusRate;
      }
    }
    return {
      rate: bestRate,
      amount: Number((monthlyGmvRmb * bestRate).toFixed(2)),
    };
  }

  async getKocDashboard(userId: string): Promise<KocDashboardData> {
    const user = await this.repo.getUserById(userId);
    if (!user) throw new AppError('USER_NOT_FOUND', '用户不存在', 404);
    if (!user.is_koc) {
      throw new AppError('KOC_ONLY', '仅认证 KOC 博主/团长可访问团长工作台', 403);
    }

    let kol = await this.repo.getKolByUserId(userId);
    if (!kol) {
      kol = await this.createSquad(userId, `${user.nickname}的 21 天元气马场`);
    }

    const events = await this.repo.listKocEvents(kol.kol_id);
    const subsidyEarned = Number(
      (kol.sample_claimed_count * KOC_DEFAULTS.sampleSubsidyRmb).toFixed(2),
    );
    const repurchaseCommission = Number((kol.monthly_gmv_rmb * kol.commission_rate).toFixed(2));
    const tier = this.computeTierBonus(kol.monthly_gmv_rmb);

    return {
      attribution: kol,
      weekly_completion_rate:
        kol.member_count > 0
          ? Number(((kol.qualified_member_count / kol.member_count) * 100).toFixed(1))
          : 0,
      subsidy_earned_rmb: subsidyEarned,
      repurchase_commission_rmb: repurchaseCommission,
      tier_bonus_rmb: tier.amount,
      tier_bonus_rate: tier.rate,
      recent_events: events,
    };
  }

  async createSquad(
    userId: string,
    squadName: string,
    customInviteCode?: string,
  ): Promise<KolAttribution> {
    const user = await this.repo.getUserById(userId);
    if (!user) throw new AppError('USER_NOT_FOUND', '用户不存在', 404);
    if (!user.is_koc) throw new AppError('KOC_ONLY', '需要认证 KOC 身份才可创建博主跑团', 403);

    const existing = await this.repo.getKolByUserId(userId);
    if (existing) {
      existing.squad_name = squadName.trim() || existing.squad_name;
      await this.repo.saveKol(existing);
      return existing;
    }

    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    const kol: KolAttribution = {
      kol_id: `kol_${Date.now()}`,
      user_id: userId,
      squad_name: squadName.trim() || `${user.nickname}的 21 天元气马场`,
      invite_code: (customInviteCode?.trim() || `PR${suffix}`).toUpperCase(),
      mall_coupon_code: `KOC-${suffix}-35`,
      member_count: 1,
      qualified_member_count: 1,
      sample_claimed_count: 0,
      fullsize_orders_count: 0,
      monthly_gmv_rmb: 0,
      commission_rate: KOC_DEFAULTS.defaultCommissionRate,
      settled_amount: 0,
    };

    await this.repo.saveKol(kol);
    return kol;
  }

  async joinSquad(userId: string, inviteCode: string) {
    const user = await this.repo.getUserById(userId);
    if (!user) throw new AppError('USER_NOT_FOUND', '用户不存在', 404);

    const kol = await this.repo.getKolByInviteCode(inviteCode);
    if (!kol) throw new AppError('INVITE_CODE_NOT_FOUND', '未找到对应博主跑团码', 404);

    if (user.inviter_kol_id !== kol.kol_id) {
      user.inviter_kol_id = kol.kol_id;
      kol.member_count += 1;
      await this.repo.saveUser(user);
      await this.repo.saveKol(kol);
    }

    await this.repo.saveRelation({
      relation_id: `rel_sq_${Date.now()}`,
      user_id: userId,
      target_uid_hash: hashUid(kol.user_id),
      relation_type: 'kol_squad',
      squad_id: kol.kol_id,
      created_at: new Date().toISOString(),
    });

    return {
      joinedSquad: kol,
      user: toPublicUserProfile(user),
    };
  }

  async simulateFullsizeRepurchase(
    userId: string,
    orderAmountRmb = 399,
    buyerNickname = '试吃转化粉丝',
  ) {
    const user = await this.repo.getUserById(userId);
    if (!user) throw new AppError('USER_NOT_FOUND', '用户不存在', 404);

    const kol = user.is_koc
      ? await this.repo.getKolByUserId(userId)
      : user.inviter_kol_id
        ? await this.repo.getKolById(user.inviter_kol_id)
        : null;

    if (!kol) {
      throw new AppError('KOL_NOT_FOUND', '尚未绑定或创建 KOC 跑团', 404);
    }

    const safeAmount = Math.max(99, Math.min(5000, Number(orderAmountRmb) || 399));
    const prevTier = this.computeTierBonus(kol.monthly_gmv_rmb);

    kol.fullsize_orders_count += 1;
    kol.monthly_gmv_rmb = Number((kol.monthly_gmv_rmb + safeAmount).toFixed(2));

    const baseCommission = Number((safeAmount * kol.commission_rate).toFixed(2));
    const nextTier = this.computeTierBonus(kol.monthly_gmv_rmb);
    const tierDelta = Number(Math.max(0, nextTier.amount - prevTier.amount).toFixed(2));

    kol.settled_amount = Number((kol.settled_amount + baseCommission + tierDelta).toFixed(2));
    await this.repo.saveKol(kol);

    await this.repo.appendKocEvent({
      id: `koc_ev_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      kol_id: kol.kol_id,
      type: 'fullsize_repurchase',
      member_nickname: buyerNickname,
      amount_rmb: safeAmount,
      commission_rmb: Number((baseCommission + tierDelta).toFixed(2)),
      created_at: new Date().toISOString(),
    });

    return {
      orderAmountRmb: safeAmount,
      baseCommission,
      tierDelta,
      attribution: kol,
    };
  }
}
