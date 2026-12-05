import {
  DEFAULT_EQUIPPED_SKIN,
  GENTLE_REMINDER_TEMPLATES,
  KOC_DEFAULTS,
  RACE_REPLAY_DURATION_SEC,
  THEME_BADGES,
  WEEKLY_RACE_GOAL_STEPS,
  WEEKLY_RACE_REWARD_POINTS,
  assertAntiBullyingText,
  findExchangeItem,
  type ExchangeItem,
  type RaceParticipant,
  type RaceReplayData,
  type SquadBoardResponse,
  type SquadMemberGap,
  type WeeklyRace,
} from '@pony-run/shared';
import { MockWeChatAdapter, type WeChatAdapter } from '../adapters/wechat.js';
import type { PonyRepository } from '../db/repository.js';
import { getCurrentWeekId, hashUid } from '../db/seed.js';
import { AppError } from '../utils/errors.js';

function seededRandom(seed: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class RaceService {
  private readonly wechat: WeChatAdapter;

  constructor(private readonly repo: PonyRepository, wechat?: WeChatAdapter) {
    this.wechat = wechat ?? new MockWeChatAdapter();
  }

  async getCurrentRace(userId: string) {
    const user = await this.repo.getUserById(userId);
    const pony = await this.repo.getPonyByUserId(userId);
    if (!user || !pony) throw new AppError('USER_NOT_FOUND', '用户不存在', 404);

    const weekId = getCurrentWeekId();
    let race = await this.repo.getWeeklyRace(weekId, userId);
    if (!race) {
      race = {
        week_id: weekId,
        user_id: userId,
        team_code: user.team_code,
        weekly_total_steps: pony.weekly_stamina,
        is_qualified: pony.weekly_stamina >= WEEKLY_RACE_GOAL_STEPS,
        earned_points: 0,
        replay_seed: `${weekId}:${userId}:v1`,
        settled_at: null,
      };
      await this.repo.saveWeeklyRace(race);
    }

    return {
      race,
      goalSteps: WEEKLY_RACE_GOAL_STEPS,
      rewardPoints: WEEKLY_RACE_REWARD_POINTS,
      pointsBalance: user.points_balance,
    };
  }

  async settleWeeklyRace(userId: string) {
    const user = await this.repo.getUserById(userId);
    const pony = await this.repo.getPonyByUserId(userId);
    if (!user || !pony) throw new AppError('USER_NOT_FOUND', '用户不存在', 404);

    const weekId = getCurrentWeekId();
    let race = await this.repo.getWeeklyRace(weekId, userId);
    if (!race) {
      race = {
        week_id: weekId,
        user_id: userId,
        team_code: user.team_code,
        weekly_total_steps: pony.weekly_stamina,
        is_qualified: pony.weekly_stamina >= WEEKLY_RACE_GOAL_STEPS,
        earned_points: 0,
        replay_seed: `${weekId}:${userId}:v1`,
        settled_at: null,
      };
    }

    if (race.settled_at) {
      return {
        alreadySettled: true,
        race,
        pointsBalance: user.points_balance,
        replay: await this.getReplay(userId, weekId),
      };
    }

    const qualified = race.weekly_total_steps >= WEEKLY_RACE_GOAL_STEPS;
    const reward = qualified ? WEEKLY_RACE_REWARD_POINTS : 0;

    race.is_qualified = qualified;
    race.earned_points = reward;
    race.settled_at = new Date().toISOString();
    await this.repo.saveWeeklyRace(race);

    if (reward > 0) {
      user.points_balance += reward;
      await this.repo.saveUser(user);
      await this.repo.appendPointsLedger({
        ledger_id: `led_race_${weekId}_${userId}`,
        user_id: userId,
        delta_points: reward,
        source_type: 'weekly_race',
        redeem_code: null,
        description: `${weekId} 周赛完赛结算（累计 ${race.weekly_total_steps.toLocaleString('en-US')} 步）`,
        created_at: race.settled_at,
      });

      if (user.inviter_kol_id) {
        const kol = await this.repo.getKolById(user.inviter_kol_id);
        if (kol) {
          kol.qualified_member_count += 1;
          await this.repo.saveKol(kol);
        }
      }
    }

    return {
      alreadySettled: false,
      race,
      pointsBalance: user.points_balance,
      replay: await this.getReplay(userId, weekId),
    };
  }

  async getReplay(userId: string, weekId = getCurrentWeekId()): Promise<RaceReplayData> {
    const user = await this.repo.getUserById(userId);
    const pony = await this.repo.getPonyByUserId(userId);
    if (!user || !pony) throw new AppError('USER_NOT_FOUND', '用户不存在', 404);

    const race = (await this.repo.getWeeklyRace(weekId, userId)) ?? {
      week_id: weekId,
      user_id: userId,
      team_code: user.team_code,
      weekly_total_steps: pony.weekly_stamina,
      is_qualified: pony.weekly_stamina >= WEEKLY_RACE_GOAL_STEPS,
      earned_points: 0,
      replay_seed: `${weekId}:${userId}:v1`,
      settled_at: null,
    };

    const allUsers = await this.repo.getAllUsers();
    const otherUsers = allUsers.filter((u) => u.user_id !== userId).slice(0, 5);
    const poolUsers = [user, ...otherUsers];
    const rng = seededRandom(race.replay_seed);

    const rawParticipants = await Promise.all(
      poolUsers.map(async (u, idx) => {
        const p = await this.repo.getPonyByUserId(u.user_id);
        const steps = u.user_id === userId ? race.weekly_total_steps : p?.weekly_stamina ?? 28_000;
        const speedBase = 0.8 + Math.min(steps / 45_000, 1) * 0.25;
        const keyframes: number[] = [0];
        let acc = 0;
        for (let step = 1; step <= 11; step++) {
          const jitter = 0.72 + rng() * 0.56;
          acc += speedBase * jitter;
          keyframes.push(acc);
        }
        const totalAcc = acc || 1;
        const normalized = keyframes.map((v, i) =>
          i === keyframes.length - 1 ? 1 : Number((v / totalAcc).toFixed(4)),
        );
        // 冲线时间在 18s ~ 23.2s 之间，确保 24s 回放中所有小马完整冲线
        const finishTimeSec = Number(
          (22.4 - Math.min(steps / 45_000, 1) * 3.2 - rng() * 1.1 + idx * 0.05).toFixed(2),
        );
        return {
          uid_hash: hashUid(u.user_id),
          nickname: u.nickname,
          city_name: u.city_name,
          flag_code: u.flag_code,
          skin: p?.equipped_skin_json ?? DEFAULT_EQUIPPED_SKIN,
          isSelf: u.user_id === userId,
          weeklySteps: steps,
          finishTimeSec,
          finishRank: 0,
          keyframes: normalized,
        };
      }),
    );

    rawParticipants.sort((a, b) => a.finishTimeSec - b.finishTimeSec);
    const participants: RaceParticipant[] = rawParticipants.map((p, idx) => ({
      ...p,
      finishRank: idx + 1,
    }));

    const selfEntry = participants.find((p) => p.isSelf) ?? participants[0]!;

    return {
      week_id: weekId,
      replay_seed: race.replay_seed,
      duration_sec: RACE_REPLAY_DURATION_SEC,
      self_rank: selfEntry.finishRank,
      team_contribution_steps: race.weekly_total_steps,
      earned_points: race.earned_points,
      participants,
    };
  }

  async getSquadBoard(userId: string): Promise<SquadBoardResponse> {
    const user = await this.repo.getUserById(userId);
    if (!user) throw new AppError('USER_NOT_FOUND', '用户不存在', 404);

    const allUsers = await this.repo.getAllUsers();
    const kol = user.inviter_kol_id
      ? await this.repo.getKolById(user.inviter_kol_id)
      : await this.repo.getKolByUserId(userId);

    const candidateUsers = allUsers.filter(
      (u) =>
        u.user_id === userId ||
        (kol && (u.inviter_kol_id === kol.kol_id || u.user_id === kol.user_id)) ||
        u.region_code === 'CN',
    );

    const members: SquadMemberGap[] = [];
    for (const m of candidateUsers.slice(0, 6)) {
      const p = await this.repo.getPonyByUserId(m.user_id);
      const weeklySteps = p?.weekly_stamina ?? 0;
      const gap = Math.max(0, WEEKLY_RACE_GOAL_STEPS - weeklySteps);
      members.push({
        uid_hash: hashUid(m.user_id),
        nickname: m.nickname,
        city_name: m.city_name,
        flag_code: m.flag_code,
        weekly_steps: weeklySteps,
        gap_to_goal: gap,
        is_qualified: gap === 0,
      });
    }

    members.sort((a, b) => b.weekly_steps - a.weekly_steps);

    return {
      squad_name: kol?.squad_name ?? '同城互督小队',
      thursday_nudge_enabled: user.thursday_nudge_enabled,
      gentle_reminder_templates: [...GENTLE_REMINDER_TEMPLATES],
      members,
    };
  }

  async sendGentleNudge(userId: string, textOrTemplateId: string) {
    const user = await this.repo.getUserById(userId);
    if (!user) throw new AppError('USER_NOT_FOUND', '用户不存在', 404);

    const tpl = GENTLE_REMINDER_TEMPLATES.find((t) => t.id === textOrTemplateId);
    const finalText = tpl ? tpl.text : textOrTemplateId;
    try {
      assertAntiBullyingText(finalText);
    } catch (err) {
      throw new AppError('ANTI_BULLYING_VIOLATION', (err as Error).message, 400);
    }

    return {
      sent: true,
      senderNickname: user.nickname,
      message: finalText,
      deliveredAt: new Date().toISOString(),
    };
  }

  async listBadges(userId: string) {
    const pony = await this.repo.getPonyByUserId(userId);
    if (!pony) throw new AppError('PONY_NOT_FOUND', '小马档案不存在', 404);

    return {
      unlockedIds: pony.showcase_badge_ids,
      catalog: THEME_BADGES,
    };
  }

  async claimBadge(userId: string, badgeId: string) {
    const badge = THEME_BADGES.find((b) => b.badge_id === badgeId);
    if (!badge) throw new AppError('BADGE_NOT_FOUND', '主题徽章不存在', 404);

    const user = await this.repo.getUserById(userId);
    const pony = await this.repo.getPonyByUserId(userId);
    if (!user || !pony) throw new AppError('USER_NOT_FOUND', '用户不存在', 404);

    if (pony.showcase_badge_ids.includes(badgeId)) {
      return { alreadyClaimed: true, pony, pointsBalance: user.points_balance };
    }

    if (pony.weekly_stamina < badge.goal_steps) {
      throw new AppError(
        'BADGE_GOAL_NOT_MET',
        `点亮「${badge.title}」需本周累计 ${badge.goal_steps.toLocaleString('en-US')} 步`,
        400,
      );
    }

    pony.showcase_badge_ids.push(badgeId);
    user.points_balance += badge.reward_points;
    await this.repo.savePony(pony);
    await this.repo.saveUser(user);
    await this.repo.appendPointsLedger({
      ledger_id: `led_badge_${Date.now()}`,
      user_id: userId,
      delta_points: badge.reward_points,
      source_type: 'badge_bonus',
      redeem_code: null,
      description: `点亮主题徽章「${badge.title}」奖励`,
      created_at: new Date().toISOString(),
    });

    return {
      alreadyClaimed: false,
      badge,
      pony,
      pointsBalance: user.points_balance,
    };
  }

  async redeemExchangeItem(userId: string, itemId: string, postagePaid: boolean) {
    if (itemId.includes('fullsize')) {
      throw new AppError(
        'FULLSIZE_FREE_REDEEM_FORBIDDEN',
        'PRD 商业红线：正装健康食品仅在独立商城付现购买（绑定博主分佣），严禁积分免费兑换正装',
        400,
      );
    }

    const item: ExchangeItem | undefined = findExchangeItem(itemId);
    if (!item) throw new AppError('EXCHANGE_ITEM_NOT_FOUND', '兑换商品不存在', 404);
    if (item.is_fullsize_free) {
      throw new AppError('FULLSIZE_FREE_REDEEM_FORBIDDEN', '正装不开放免费兑换', 400);
    }

    const user = await this.repo.getUserById(userId);
    const pony = await this.repo.getPonyByUserId(userId);
    if (!user || !pony) throw new AppError('USER_NOT_FOUND', '用户不存在', 404);

    if (user.points_balance < item.cost_points) {
      throw new AppError(
        'INSUFFICIENT_POINTS',
        `积分不足（需要 ${item.cost_points} 积分，当前 ${user.points_balance}）`,
        400,
      );
    }

    if ((item.postage_rmb ?? 0) > 0 && !postagePaid) {
      throw new AppError(
        'POSTAGE_REQUIRED',
        `防羊毛阀校验：需自付 ¥${item.postage_rmb} 邮费方可生成试吃小样商城核销单`,
        400,
      );
    }

    user.points_balance -= item.cost_points;

    if (item.extra_rest_days) {
      user.rest_days_left += item.extra_rest_days;
    }
    if (item.skin_id && !pony.unlocked_skin_ids.includes(item.skin_id)) {
      pony.unlocked_skin_ids.push(item.skin_id);
      await this.repo.savePony(pony);
    }

    const redeemCode = `PR-${Date.now().toString(36).toUpperCase()}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;

    await this.repo.saveUser(user);
    await this.repo.appendPointsLedger({
      ledger_id: `led_ex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      user_id: userId,
      delta_points: -item.cost_points,
      source_type:
        item.tier === 'virtual'
          ? 'exchange_virtual'
          : item.tier === 'high_physical'
            ? 'exchange_box'
            : 'exchange_sample',
      redeem_code: redeemCode,
      description: `兑换「${item.title}」`,
      created_at: new Date().toISOString(),
    });

    let kolCouponCode: string | null = null;
    if (item.tier === 'low_physical' && (item.postage_rmb ?? 0) > 0 && user.inviter_kol_id) {
      const kol = await this.repo.getKolById(user.inviter_kol_id);
      if (kol) {
        kolCouponCode = kol.mall_coupon_code;
        kol.sample_claimed_count += 1;
        kol.settled_amount = Number(
          (kol.settled_amount + KOC_DEFAULTS.sampleSubsidyRmb).toFixed(2),
        );
        await this.repo.saveKol(kol);
        await this.repo.appendKocEvent({
          id: `koc_ev_${Date.now()}`,
          kol_id: kol.kol_id,
          type: 'sample_claim',
          member_nickname: user.nickname,
          amount_rmb: item.postage_rmb ?? 6.9,
          commission_rmb: KOC_DEFAULTS.sampleSubsidyRmb,
          created_at: new Date().toISOString(),
        });
      }
    }

    const mallJump = item.requires_mall_jump
      ? this.wechat.buildMiniProgramMallJump({
          redeemCode,
          itemId: item.id,
          postageRmb: item.postage_rmb ?? 0,
          kolCouponCode,
        })
      : null;

    return {
      redeemed: item,
      redeemCode,
      pointsBalance: user.points_balance,
      restDaysLeft: user.rest_days_left,
      mallJump,
    };
  }
}
