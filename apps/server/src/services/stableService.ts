import {
  HARVEST_BOX_NODES,
  PONY_SKIN_SETS,
  WEEKLY_RACE_GOAL_STEPS,
  assertAntiBullyingText,
  calculateEffectiveSteps,
  findSkinSetById,
  pickEmotionBubble,
  type DailySteps,
  type EquippedSkin,
  type HealthSource,
  type StableOverviewResponse,
  type WeeklyRace,
} from '@pony-run/shared';
import { normalizeHealthSyncPayload } from '../adapters/healthSync.js';
import type { PonyRepository } from '../db/repository.js';
import { getCurrentWeekId, getTodayDateStr } from '../db/seed.js';
import { AppError, toPublicUserProfile } from '../utils/errors.js';

export class StableService {
  constructor(private readonly repo: PonyRepository) {}

  private async requireUserAndPony(userId: string) {
    const user = await this.repo.getUserById(userId);
    if (!user) throw new AppError('USER_NOT_FOUND', '用户不存在', 404);
    const pony = await this.repo.getPonyByUserId(userId);
    if (!pony) throw new AppError('PONY_NOT_FOUND', '小马档案不存在', 404);
    return { user, pony };
  }

  private async ensureTodaySteps(userId: string, date = getTodayDateStr()): Promise<DailySteps> {
    const existing = await this.repo.getDailySteps(userId, date);
    if (existing) return existing;
    const blank: DailySteps = {
      log_id: `${userId}_${date}`,
      user_id: userId,
      date,
      raw_steps: 0,
      effective_steps: 0,
      excess_coins_awarded: 0,
      boxes_claimed_mask: 0,
      is_rest_day: false,
      source: 'pedometer',
      synced_at: new Date().toISOString(),
    };
    await this.repo.saveDailySteps(blank);
    return blank;
  }

  private async ensureWeeklyRace(
    userId: string,
    teamCode: string,
    fallbackStamina: number,
  ): Promise<WeeklyRace> {
    const weekId = getCurrentWeekId();
    const existing = await this.repo.getWeeklyRace(weekId, userId);
    if (existing) return existing;
    const created: WeeklyRace = {
      week_id: weekId,
      user_id: userId,
      team_code: teamCode,
      weekly_total_steps: fallbackStamina,
      is_qualified: fallbackStamina >= WEEKLY_RACE_GOAL_STEPS,
      earned_points: 0,
      replay_seed: `${weekId}:${userId}:v1`,
      settled_at: null,
    };
    await this.repo.saveWeeklyRace(created);
    return created;
  }

  async getOverview(userId: string): Promise<StableOverviewResponse> {
    const { user, pony } = await this.requireUserAndPony(userId);
    const today = await this.ensureTodaySteps(userId);
    const race = await this.ensureWeeklyRace(userId, user.team_code, pony.weekly_stamina);
    const gw = await this.repo.getGatewayConfig();
    const standings = await this.repo.listTeamStandings(gw.single_zone_mode);

    const myTeam = standings.find((t) => t.team_code === user.team_code) ?? standings[0]!;
    const rivalTeam =
      standings.find((t) => t.team_code !== myTeam.team_code) ?? standings[0]!;

    return {
      user: toPublicUserProfile(user),
      pony,
      today,
      emotionBubble: pickEmotionBubble(today.raw_steps),
      weeklyProgress: {
        week_id: race.week_id,
        weekly_total_steps: race.weekly_total_steps,
        goal_steps: WEEKLY_RACE_GOAL_STEPS,
        is_qualified: race.is_qualified,
        settled_at: race.settled_at,
      },
      teamTug: {
        singleZoneMode: gw.single_zone_mode,
        myTeam,
        rivalTeam,
        topTeams: standings.slice(0, 6),
      },
    };
  }

  async syncSteps(
    userId: string,
    rawSteps: number,
    source: HealthSource,
    date = getTodayDateStr(),
  ) {
    if (!Number.isFinite(rawSteps) || rawSteps < 0) {
      throw new AppError('INVALID_STEPS', '步数必须为非负整数', 400);
    }

    const { user, pony } = await this.requireUserAndPony(userId);
    const existing = await this.ensureTodaySteps(userId, date);
    const normalized = normalizeHealthSyncPayload({ rawSteps, source, date });

    // 取当日最高值防止多端切换导致步数回退，并精准计算增量以保证幂等性
    const nextRaw = Math.max(existing.raw_steps, normalized.rawSteps);
    const nextCalc = calculateEffectiveSteps(nextRaw);

    const deltaEffective = Math.max(0, nextCalc.effectiveSteps - existing.effective_steps);
    const deltaExcessCoins = Math.max(
      0,
      nextCalc.excessFashionCoins - existing.excess_coins_awarded,
    );

    const updatedRecord: DailySteps = {
      ...existing,
      raw_steps: nextCalc.rawSteps,
      effective_steps: nextCalc.effectiveSteps,
      excess_coins_awarded: existing.excess_coins_awarded + deltaExcessCoins,
      source,
      synced_at: new Date().toISOString(),
    };
    await this.repo.saveDailySteps(updatedRecord);

    // 先以更新前的 weekly_stamina 初始化周赛记录，避免新一周首次同步时重复累加 deltaEffective
    const prevStamina = pony.weekly_stamina;
    pony.weekly_stamina += deltaEffective;
    pony.fashion_coins += deltaExcessCoins;
    await this.repo.savePony(pony);

    const race = await this.ensureWeeklyRace(userId, user.team_code, prevStamina);
    race.weekly_total_steps += deltaEffective;
    race.is_qualified = race.weekly_total_steps >= WEEKLY_RACE_GOAL_STEPS;
    await this.repo.saveWeeklyRace(race);

    if (deltaEffective > 0) {
      await this.repo.incrementTeamSteps(user.team_code, deltaEffective);
    }

    return {
      today: updatedRecord,
      pony,
      deltaEffective,
      deltaExcessCoins,
      overview: await this.getOverview(userId),
    };
  }

  async claimBox(userId: string, boxKey: 'morning' | 'noon' | 'evening', date = getTodayDateStr()) {
    const node = HARVEST_BOX_NODES.find((b) => b.key === boxKey);
    if (!node) throw new AppError('INVALID_BOX', '未知的收菜宝箱节点', 400);

    const { pony } = await this.requireUserAndPony(userId);
    const today = await this.ensureTodaySteps(userId, date);

    if (today.raw_steps < node.steps) {
      throw new AppError(
        'STEPS_NOT_REACHED',
        `还差 ${node.steps - today.raw_steps} 步即可开启「${node.label}」`,
        400,
      );
    }

    if ((today.boxes_claimed_mask & node.bit) !== 0) {
      throw new AppError('BOX_ALREADY_CLAIMED', `「${node.label}」今日已经收过啦`, 409);
    }

    today.boxes_claimed_mask |= node.bit;
    await this.repo.saveDailySteps(today);

    pony.fashion_coins += node.coins;
    pony.hay_count += node.hay;
    await this.repo.savePony(pony);

    return {
      claimed: node,
      today,
      pony,
      overview: await this.getOverview(userId),
    };
  }

  async activateRestDay(userId: string, date = getTodayDateStr()) {
    const { user } = await this.requireUserAndPony(userId);
    const today = await this.ensureTodaySteps(userId, date);

    if (today.is_rest_day) {
      throw new AppError('REST_DAY_ALREADY_ACTIVE', '今日已经处于休养保护中', 409);
    }
    if (user.rest_days_left <= 0) {
      throw new AppError(
        'NO_REST_DAYS_LEFT',
        '本周免费休养日已用完，可在积分商城兑换额外休养冻结卡',
        400,
      );
    }

    user.rest_days_left -= 1;
    today.is_rest_day = true;
    await this.repo.saveUser(user);
    await this.repo.saveDailySteps(today);

    return {
      message: '已启用「小马休养日」：今天雨天/加班安心休息，连胜天数已妥善保护',
      overview: await this.getOverview(userId),
    };
  }

  async equipSkin(userId: string, skinInput: Record<string, unknown>) {
    // 严格守卫：绝不接受任何竞技属性字段
    const allowedSlots = new Set<keyof EquippedSkin>([
      'coat',
      'mane',
      'saddle',
      'accessory',
      'background',
    ]);
    for (const key of Object.keys(skinInput)) {
      if (!allowedSlots.has(key as keyof EquippedSkin)) {
        throw new AppError(
          'SKIN_ATTRIBUTES_FORBIDDEN',
          `统一底马皮肤仅限纯外观 5 槽位，禁止传入字段 "${key}"`,
          400,
        );
      }
    }

    const { pony } = await this.requireUserAndPony(userId);

    // 校验所穿戴的槽位是否属于用户已解锁的外观套装（支持跨已解锁套装自由混搭）
    const unlockedSets = PONY_SKIN_SETS.filter((s) => pony.unlocked_skin_ids.includes(s.set_id));
    const slotKeys: Array<keyof EquippedSkin> = [
      'coat',
      'mane',
      'saddle',
      'accessory',
      'background',
    ];
    for (const slot of slotKeys) {
      const requested = skinInput[slot];
      if (typeof requested !== 'string') continue;
      const isOwned =
        requested === pony.equipped_skin_json[slot] ||
        unlockedSets.some((s) => s.slots[slot] === requested);
      if (!isOwned) {
        throw new AppError(
          'SKIN_NOT_UNLOCKED',
          `外观部件 "${requested}" 尚未解锁，请先用风尚币或积分解锁对应套装`,
          403,
        );
      }
    }

    const nextSkin: EquippedSkin = {
      coat: typeof skinInput.coat === 'string' ? skinInput.coat : pony.equipped_skin_json.coat,
      mane: typeof skinInput.mane === 'string' ? skinInput.mane : pony.equipped_skin_json.mane,
      saddle:
        typeof skinInput.saddle === 'string' ? skinInput.saddle : pony.equipped_skin_json.saddle,
      accessory:
        typeof skinInput.accessory === 'string'
          ? skinInput.accessory
          : pony.equipped_skin_json.accessory,
      background:
        typeof skinInput.background === 'string'
          ? skinInput.background
          : pony.equipped_skin_json.background,
    };

    pony.equipped_skin_json = nextSkin;
    await this.repo.savePony(pony);
    return { pony };
  }

  async renamePony(userId: string, rawName: string) {
    const trimmed = rawName.trim();
    if (trimmed.length < 1 || trimmed.length > 16) {
      throw new AppError('INVALID_PONY_NAME', '小马名字需为 1–16 个字符', 400);
    }
    try {
      assertAntiBullyingText(trimmed);
    } catch (err) {
      throw new AppError('ANTI_BULLYING_VIOLATION', (err as Error).message, 400);
    }

    const { pony } = await this.requireUserAndPony(userId);
    pony.pony_name = trimmed;
    await this.repo.savePony(pony);
    return { pony };
  }

  async unlockSkinSet(userId: string, setId: string) {
    const skinSet = findSkinSetById(setId);
    if (!skinSet) throw new AppError('SKIN_NOT_FOUND', '换装套装不存在', 404);

    const { user, pony } = await this.requireUserAndPony(userId);
    if (pony.unlocked_skin_ids.includes(setId)) {
      pony.equipped_skin_json = { ...skinSet.slots };
      await this.repo.savePony(pony);
      return { pony, user: toPublicUserProfile(user), unlockedNow: false };
    }

    if (skinSet.unlock_type === 'fashion_coins') {
      if (pony.fashion_coins < skinSet.unlock_cost) {
        throw new AppError(
          'INSUFFICIENT_COINS',
          `风尚币不足（需要 ${skinSet.unlock_cost}，当前 ${pony.fashion_coins}）`,
          400,
        );
      }
      pony.fashion_coins -= skinSet.unlock_cost;
    } else if (skinSet.unlock_type === 'points') {
      if (user.points_balance < skinSet.unlock_cost) {
        throw new AppError(
          'INSUFFICIENT_POINTS',
          `积分不足（需要 ${skinSet.unlock_cost}，当前 ${user.points_balance}）`,
          400,
        );
      }
      user.points_balance -= skinSet.unlock_cost;
      await this.repo.saveUser(user);
      await this.repo.appendPointsLedger({
        ledger_id: `led_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        user_id: userId,
        delta_points: -skinSet.unlock_cost,
        source_type: 'exchange_virtual',
        redeem_code: null,
        description: `解锁马厩纯外观套装「${skinSet.name}」`,
        created_at: new Date().toISOString(),
      });
    }

    pony.unlocked_skin_ids.push(setId);
    pony.equipped_skin_json = { ...skinSet.slots };
    await this.repo.savePony(pony);

    return { pony, user: toPublicUserProfile(user), unlockedNow: true };
  }

  async claimOptionalRewardAd(userId: string) {
    const { pony } = await this.requireUserAndPony(userId);
    const bonusCoins = 60;
    pony.fashion_coins += bonusCoins;
    await this.repo.savePony(pony);
    return {
      bonusCoins,
      pony,
      message: `已完成可选激励视频体验，获得 +${bonusCoins} 纯外观风尚币`,
    };
  }
}
