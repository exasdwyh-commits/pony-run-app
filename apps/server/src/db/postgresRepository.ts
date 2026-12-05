import { Pool } from 'pg';
import { Redis } from 'ioredis';
import {
  TEAM_CATALOG,
  type BuddyRelation,
  type DailySteps,
  type GlobalPostcard,
  type KolAttribution,
  type PointsLedger,
  type Pony,
  type RegionCode,
  type TeamStanding,
  type UserLocal,
  type WeeklyRace,
} from '@pony-run/shared';
import type { GatewayConfigState, KocEventLog, PonyRepository } from './repository.js';
import { createInitialSeedData } from './seed.js';

/**
 * 生产双区隔离仓储：
 * - cnPool 仅负责国内核心区 PII / 步数 / 积分 / 分佣账本
 * - globalPool 仅负责全球最小化脱敏明信片与轻关系
 * - redis ZSET 维护阵营实时总步数榜单
 */
export class PostgresDualZoneRepository implements PonyRepository {
  private readonly cnPool: Pool;
  private readonly globalPool: Pool;
  private readonly redis: Redis;
  private readonly fallbackKocEvents: KocEventLog[] = [];
  private readonly exporterCache = new Set<string>();

  constructor(cnDatabaseUrl: string, globalDatabaseUrl: string, redisUrl: string) {
    this.cnPool = new Pool({ connectionString: cnDatabaseUrl });
    this.globalPool = new Pool({ connectionString: globalDatabaseUrl });
    this.redis = new Redis(redisUrl);
  }

  async ensureSeeded(): Promise<void> {
    const existing = await this.cnPool.query('SELECT COUNT(*)::int AS cnt FROM users_local');
    if ((existing.rows[0]?.cnt ?? 0) > 0) return;

    const seed = createInitialSeedData();
    for (const u of seed.users) {
      if (u.region_code === 'CN') await this.saveUser(u);
    }
    for (const p of seed.ponies) {
      const owner = seed.users.find((u) => u.user_id === p.user_id);
      if (owner?.region_code === 'CN') await this.savePony(p);
    }
    for (const d of seed.dailySteps) await this.saveDailySteps(d);
    for (const r of seed.weeklyRaces) await this.saveWeeklyRace(r);
    for (const l of seed.pointsLedger) await this.appendPointsLedger(l);
    for (const k of seed.kols) await this.saveKol(k);
    for (const pc of seed.postcards) await this.savePostcard(pc);
    for (const rel of seed.relations) await this.saveRelation(rel);
    for (const team of seed.teamStandings) {
      await this.globalPool.query(
        `INSERT INTO team_step_aggregates (team_code, team_name, region_code, flag_code, total_steps, member_count)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (team_code) DO NOTHING`,
        [team.team_code, team.team_name, team.region_code, team.flag_code, team.total_steps, team.member_count],
      );
      await this.redis.zadd('team:standings:total', team.total_steps, team.team_code);
    }
    await this.saveGatewayConfig(seed.gatewayConfig);
  }

  async getUserById(userId: string): Promise<UserLocal | null> {
    const res = await this.cnPool.query('SELECT * FROM users_local WHERE user_id = $1', [userId]);
    if (!res.rows[0]) return null;
    return this.mapUserRow(res.rows[0]);
  }

  async getUserByOpenId(openid: string): Promise<UserLocal | null> {
    const res = await this.cnPool.query('SELECT * FROM users_local WHERE wechat_openid = $1', [openid]);
    if (!res.rows[0]) return null;
    return this.mapUserRow(res.rows[0]);
  }

  async getAllUsers(): Promise<UserLocal[]> {
    const res = await this.cnPool.query('SELECT * FROM users_local ORDER BY created_at ASC');
    return res.rows.map((r) => this.mapUserRow(r));
  }

  async saveUser(user: UserLocal): Promise<void> {
    await this.cnPool.query(
      `INSERT INTO users_local (
        user_id, region_code, phone_hash, wechat_openid, nickname, avatar_pony_id,
        city_name, flag_code, team_code, inviter_kol_id, streak_days, rest_days_left,
        cross_border_consent_at, thursday_nudge_enabled, is_koc, points_balance, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
      ON CONFLICT (user_id) DO UPDATE SET
        nickname = EXCLUDED.nickname,
        city_name = EXCLUDED.city_name,
        team_code = EXCLUDED.team_code,
        inviter_kol_id = EXCLUDED.inviter_kol_id,
        streak_days = EXCLUDED.streak_days,
        rest_days_left = EXCLUDED.rest_days_left,
        cross_border_consent_at = EXCLUDED.cross_border_consent_at,
        thursday_nudge_enabled = EXCLUDED.thursday_nudge_enabled,
        is_koc = EXCLUDED.is_koc,
        points_balance = EXCLUDED.points_balance`,
      [
        user.user_id,
        user.region_code,
        user.phone_hash,
        user.wechat_openid,
        user.nickname,
        user.avatar_pony_id,
        user.city_name,
        user.flag_code,
        user.team_code,
        user.inviter_kol_id,
        user.streak_days,
        user.rest_days_left,
        user.cross_border_consent_at,
        user.thursday_nudge_enabled,
        user.is_koc,
        user.points_balance,
        user.created_at,
      ],
    );
  }

  async getPonyByUserId(userId: string): Promise<Pony | null> {
    const res = await this.cnPool.query('SELECT * FROM ponies WHERE user_id = $1', [userId]);
    if (!res.rows[0]) return null;
    const r = res.rows[0];
    return {
      pony_id: r.pony_id,
      user_id: r.user_id,
      pony_name: r.pony_name,
      equipped_skin_json: r.equipped_skin_json,
      unlocked_skin_ids: r.unlocked_skin_ids,
      weekly_stamina: Number(r.weekly_stamina),
      fashion_coins: Number(r.fashion_coins),
      hay_count: Number(r.hay_count),
      showcase_badge_ids: r.showcase_badge_ids,
    };
  }

  async savePony(pony: Pony): Promise<void> {
    await this.cnPool.query(
      `INSERT INTO ponies (
        pony_id, user_id, pony_name, equipped_skin_json, unlocked_skin_ids,
        weekly_stamina, fashion_coins, hay_count, showcase_badge_ids
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      ON CONFLICT (pony_id) DO UPDATE SET
        pony_name = EXCLUDED.pony_name,
        equipped_skin_json = EXCLUDED.equipped_skin_json,
        unlocked_skin_ids = EXCLUDED.unlocked_skin_ids,
        weekly_stamina = EXCLUDED.weekly_stamina,
        fashion_coins = EXCLUDED.fashion_coins,
        hay_count = EXCLUDED.hay_count,
        showcase_badge_ids = EXCLUDED.showcase_badge_ids`,
      [
        pony.pony_id,
        pony.user_id,
        pony.pony_name,
        JSON.stringify(pony.equipped_skin_json),
        JSON.stringify(pony.unlocked_skin_ids),
        pony.weekly_stamina,
        pony.fashion_coins,
        pony.hay_count,
        JSON.stringify(pony.showcase_badge_ids),
      ],
    );
  }

  async getDailySteps(userId: string, date: string): Promise<DailySteps | null> {
    const res = await this.cnPool.query(
      'SELECT * FROM daily_steps WHERE user_id = $1 AND date = $2',
      [userId, date],
    );
    return res.rows[0] ? this.mapDailyStepsRow(res.rows[0]) : null;
  }

  async listDailySteps(userId: string): Promise<DailySteps[]> {
    const res = await this.cnPool.query(
      'SELECT * FROM daily_steps WHERE user_id = $1 ORDER BY date DESC',
      [userId],
    );
    return res.rows.map((r) => this.mapDailyStepsRow(r));
  }

  async saveDailySteps(record: DailySteps): Promise<void> {
    await this.cnPool.query(
      `INSERT INTO daily_steps (
        log_id, user_id, date, raw_steps, effective_steps, excess_coins_awarded,
        boxes_claimed_mask, is_rest_day, source, synced_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      ON CONFLICT (user_id, date) DO UPDATE SET
        raw_steps = EXCLUDED.raw_steps,
        effective_steps = EXCLUDED.effective_steps,
        excess_coins_awarded = EXCLUDED.excess_coins_awarded,
        boxes_claimed_mask = EXCLUDED.boxes_claimed_mask,
        is_rest_day = EXCLUDED.is_rest_day,
        source = EXCLUDED.source,
        synced_at = EXCLUDED.synced_at`,
      [
        record.log_id,
        record.user_id,
        record.date,
        record.raw_steps,
        record.effective_steps,
        record.excess_coins_awarded,
        record.boxes_claimed_mask,
        record.is_rest_day,
        record.source,
        record.synced_at,
      ],
    );
  }

  async getWeeklyRace(weekId: string, userId: string): Promise<WeeklyRace | null> {
    const res = await this.cnPool.query(
      'SELECT * FROM weekly_races WHERE week_id = $1 AND user_id = $2',
      [weekId, userId],
    );
    return res.rows[0] ? this.mapRaceRow(res.rows[0]) : null;
  }

  async listWeeklyRacesByWeek(weekId: string): Promise<WeeklyRace[]> {
    const res = await this.cnPool.query('SELECT * FROM weekly_races WHERE week_id = $1', [weekId]);
    return res.rows.map((r) => this.mapRaceRow(r));
  }

  async saveWeeklyRace(race: WeeklyRace): Promise<void> {
    await this.cnPool.query(
      `INSERT INTO weekly_races (
        week_id, user_id, team_code, weekly_total_steps, is_qualified,
        earned_points, replay_seed, settled_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      ON CONFLICT (week_id, user_id) DO UPDATE SET
        weekly_total_steps = EXCLUDED.weekly_total_steps,
        is_qualified = EXCLUDED.is_qualified,
        earned_points = EXCLUDED.earned_points,
        replay_seed = EXCLUDED.replay_seed,
        settled_at = EXCLUDED.settled_at`,
      [
        race.week_id,
        race.user_id,
        race.team_code,
        race.weekly_total_steps,
        race.is_qualified,
        race.earned_points,
        race.replay_seed,
        race.settled_at,
      ],
    );
  }

  async incrementTeamSteps(teamCode: string, deltaSteps: number): Promise<void> {
    if (deltaSteps === 0) return;
    await this.redis.zincrby('team:standings:total', deltaSteps, teamCode);
    await this.globalPool.query(
      'UPDATE team_step_aggregates SET total_steps = total_steps + $1, updated_at = NOW() WHERE team_code = $2',
      [deltaSteps, teamCode],
    );
  }

  async listTeamStandings(singleZoneMode: boolean): Promise<TeamStanding[]> {
    const res = await this.globalPool.query('SELECT * FROM team_step_aggregates');
    const rawStandings: TeamStanding[] = res.rows.map((r) => ({
      team_code: r.team_code,
      team_name: r.team_name,
      region_code: r.region_code,
      flag_code: r.flag_code,
      total_steps: Number(r.total_steps),
      member_count: Number(r.member_count),
      rank: 0,
    }));
    const catalogFallback = TEAM_CATALOG.map((t) => ({
      team_code: t.team_code,
      team_name: t.team_name,
      region_code: t.region_code,
      flag_code: t.flag_code,
      total_steps: 0,
      member_count: 0,
      rank: 0,
    }));
    const list = rawStandings.length > 0 ? rawStandings : catalogFallback;
    return list
      .filter((t) => (!singleZoneMode ? true : t.region_code === 'CN'))
      .sort((a, b) => b.total_steps - a.total_steps)
      .map((t, i) => ({ ...t, rank: i + 1 }));
  }

  async listPostcards(): Promise<GlobalPostcard[]> {
    const res = await this.globalPool.query(
      'SELECT * FROM global_postcards ORDER BY created_at DESC',
    );
    return res.rows.map((r) => this.mapPostcardRow(r));
  }

  async getPostcardById(postcardId: string): Promise<GlobalPostcard | null> {
    const res = await this.globalPool.query(
      'SELECT * FROM global_postcards WHERE postcard_id = $1',
      [postcardId],
    );
    return res.rows[0] ? this.mapPostcardRow(res.rows[0]) : null;
  }

  async savePostcard(pc: GlobalPostcard): Promise<void> {
    await this.globalPool.query(
      `INSERT INTO global_postcards (
        postcard_id, author_uid_hash, author_nickname, region_code, flag_code, city_name,
        pony_skin_snapshot, steps_count, image_url, caption_template_id,
        audit_status_cn, audit_status_global, sticker_counts_json, grass_count,
        is_kol_post, squad_id, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
      ON CONFLICT (postcard_id) DO UPDATE SET
        audit_status_cn = EXCLUDED.audit_status_cn,
        audit_status_global = EXCLUDED.audit_status_global,
        sticker_counts_json = EXCLUDED.sticker_counts_json,
        grass_count = EXCLUDED.grass_count`,
      [
        pc.postcard_id,
        pc.author_uid_hash,
        pc.author_nickname,
        pc.region_code,
        pc.flag_code,
        pc.city_name,
        JSON.stringify(pc.pony_skin_snapshot),
        pc.steps_count,
        pc.image_url,
        pc.caption_template_id,
        pc.audit_status_cn,
        pc.audit_status_global,
        JSON.stringify(pc.sticker_counts_json),
        pc.grass_count,
        Boolean(pc.is_kol_post),
        pc.squad_id ?? null,
        pc.created_at,
      ],
    );
  }

  async listRelationsByUser(userId: string): Promise<BuddyRelation[]> {
    const res = await this.globalPool.query('SELECT * FROM buddy_relations WHERE user_id = $1', [
      userId,
    ]);
    return res.rows.map((r) => ({
      relation_id: r.relation_id,
      user_id: r.user_id,
      target_uid_hash: r.target_uid_hash,
      relation_type: r.relation_type,
      squad_id: r.squad_id,
      created_at: new Date(r.created_at).toISOString(),
    }));
  }

  async listRelationsBySquad(squadId: string): Promise<BuddyRelation[]> {
    const res = await this.globalPool.query('SELECT * FROM buddy_relations WHERE squad_id = $1', [
      squadId,
    ]);
    return res.rows.map((r) => ({
      relation_id: r.relation_id,
      user_id: r.user_id,
      target_uid_hash: r.target_uid_hash,
      relation_type: r.relation_type,
      squad_id: r.squad_id,
      created_at: new Date(r.created_at).toISOString(),
    }));
  }

  async saveRelation(rel: BuddyRelation): Promise<void> {
    await this.globalPool.query(
      `INSERT INTO buddy_relations (relation_id, user_id, target_uid_hash, relation_type, squad_id, created_at)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (user_id, target_uid_hash, relation_type) DO NOTHING`,
      [rel.relation_id, rel.user_id, rel.target_uid_hash, rel.relation_type, rel.squad_id, rel.created_at],
    );
  }

  async listPointsLedger(userId: string): Promise<PointsLedger[]> {
    const res = await this.cnPool.query(
      'SELECT * FROM points_ledger WHERE user_id = $1 ORDER BY created_at DESC',
      [userId],
    );
    return res.rows.map((r) => ({
      ledger_id: r.ledger_id,
      user_id: r.user_id,
      delta_points: Number(r.delta_points),
      source_type: r.source_type,
      redeem_code: r.redeem_code,
      description: r.description,
      created_at: new Date(r.created_at).toISOString(),
    }));
  }

  async appendPointsLedger(entry: PointsLedger): Promise<void> {
    await this.cnPool.query(
      `INSERT INTO points_ledger (ledger_id, user_id, delta_points, source_type, redeem_code, description, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [
        entry.ledger_id,
        entry.user_id,
        entry.delta_points,
        entry.source_type,
        entry.redeem_code,
        entry.description,
        entry.created_at,
      ],
    );
  }

  async getKolById(kolId: string): Promise<KolAttribution | null> {
    const res = await this.cnPool.query('SELECT * FROM kol_attribution WHERE kol_id = $1', [kolId]);
    return res.rows[0] ? this.mapKolRow(res.rows[0]) : null;
  }

  async getKolByUserId(userId: string): Promise<KolAttribution | null> {
    const res = await this.cnPool.query('SELECT * FROM kol_attribution WHERE user_id = $1', [userId]);
    return res.rows[0] ? this.mapKolRow(res.rows[0]) : null;
  }

  async getKolByInviteCode(code: string): Promise<KolAttribution | null> {
    const res = await this.cnPool.query(
      'SELECT * FROM kol_attribution WHERE UPPER(invite_code) = UPPER($1)',
      [code],
    );
    return res.rows[0] ? this.mapKolRow(res.rows[0]) : null;
  }

  async listAllKols(): Promise<KolAttribution[]> {
    const res = await this.cnPool.query('SELECT * FROM kol_attribution');
    return res.rows.map((r) => this.mapKolRow(r));
  }

  async saveKol(kol: KolAttribution): Promise<void> {
    await this.cnPool.query(
      `INSERT INTO kol_attribution (
        kol_id, user_id, squad_name, invite_code, mall_coupon_code,
        member_count, qualified_member_count, sample_claimed_count,
        fullsize_orders_count, monthly_gmv_rmb, commission_rate, settled_amount
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
      ON CONFLICT (kol_id) DO UPDATE SET
        squad_name = EXCLUDED.squad_name,
        member_count = EXCLUDED.member_count,
        qualified_member_count = EXCLUDED.qualified_member_count,
        sample_claimed_count = EXCLUDED.sample_claimed_count,
        fullsize_orders_count = EXCLUDED.fullsize_orders_count,
        monthly_gmv_rmb = EXCLUDED.monthly_gmv_rmb,
        commission_rate = EXCLUDED.commission_rate,
        settled_amount = EXCLUDED.settled_amount`,
      [
        kol.kol_id,
        kol.user_id,
        kol.squad_name,
        kol.invite_code,
        kol.mall_coupon_code,
        kol.member_count,
        kol.qualified_member_count,
        kol.sample_claimed_count,
        kol.fullsize_orders_count,
        kol.monthly_gmv_rmb,
        kol.commission_rate,
        kol.settled_amount,
      ],
    );
  }

  async listKocEvents(kolId: string): Promise<KocEventLog[]> {
    return this.fallbackKocEvents.filter((e) => e.kol_id === kolId);
  }

  async appendKocEvent(event: KocEventLog): Promise<void> {
    this.fallbackKocEvents.unshift(event);
  }

  async getGatewayConfig(): Promise<GatewayConfigState> {
    const res = await this.globalPool.query(
      "SELECT * FROM gateway_config WHERE config_key = 'default'",
    );
    const row = res.rows[0];
    return {
      single_zone_mode: Boolean(row?.single_zone_mode ?? false),
      annual_outbound_user_count: Number(row?.annual_outbound_user_count ?? 0),
      outbound_exporter_hashes: [...this.exporterCache],
    };
  }

  async saveGatewayConfig(config: GatewayConfigState): Promise<void> {
    await this.globalPool.query(
      `INSERT INTO gateway_config (config_key, single_zone_mode, annual_outbound_user_count, updated_at)
       VALUES ('default', $1, $2, NOW())
       ON CONFLICT (config_key) DO UPDATE SET
         single_zone_mode = EXCLUDED.single_zone_mode,
         annual_outbound_user_count = EXCLUDED.annual_outbound_user_count,
         updated_at = NOW()`,
      [config.single_zone_mode, config.annual_outbound_user_count],
    );
  }

  async recordOutboundExporter(uidHash: string, regionCode: RegionCode): Promise<void> {
    if (regionCode !== 'CN' || this.exporterCache.has(uidHash)) return;
    this.exporterCache.add(uidHash);
    await this.globalPool.query(
      "UPDATE gateway_config SET annual_outbound_user_count = annual_outbound_user_count + 1, updated_at = NOW() WHERE config_key = 'default'",
    );
  }

  private mapUserRow(r: Record<string, unknown>): UserLocal {
    return {
      user_id: String(r.user_id),
      region_code: r.region_code as RegionCode,
      phone_hash: r.phone_hash ? String(r.phone_hash) : null,
      wechat_openid: r.wechat_openid ? String(r.wechat_openid) : null,
      nickname: String(r.nickname),
      avatar_pony_id: String(r.avatar_pony_id),
      city_name: String(r.city_name),
      flag_code: String(r.flag_code),
      team_code: String(r.team_code),
      inviter_kol_id: r.inviter_kol_id ? String(r.inviter_kol_id) : null,
      streak_days: Number(r.streak_days),
      rest_days_left: Number(r.rest_days_left),
      cross_border_consent_at: r.cross_border_consent_at
        ? new Date(String(r.cross_border_consent_at)).toISOString()
        : null,
      thursday_nudge_enabled: Boolean(r.thursday_nudge_enabled),
      is_koc: Boolean(r.is_koc),
      points_balance: Number(r.points_balance),
      created_at: new Date(String(r.created_at)).toISOString(),
    };
  }

  private mapDailyStepsRow(r: Record<string, unknown>): DailySteps {
    return {
      log_id: String(r.log_id),
      user_id: String(r.user_id),
      date: new Date(String(r.date)).toISOString().slice(0, 10),
      raw_steps: Number(r.raw_steps),
      effective_steps: Number(r.effective_steps),
      excess_coins_awarded: Number(r.excess_coins_awarded),
      boxes_claimed_mask: Number(r.boxes_claimed_mask),
      is_rest_day: Boolean(r.is_rest_day),
      source: r.source as DailySteps['source'],
      synced_at: new Date(String(r.synced_at)).toISOString(),
    };
  }

  private mapRaceRow(r: Record<string, unknown>): WeeklyRace {
    return {
      week_id: String(r.week_id),
      user_id: String(r.user_id),
      team_code: String(r.team_code),
      weekly_total_steps: Number(r.weekly_total_steps),
      is_qualified: Boolean(r.is_qualified),
      earned_points: Number(r.earned_points),
      replay_seed: String(r.replay_seed),
      settled_at: r.settled_at ? new Date(String(r.settled_at)).toISOString() : null,
    };
  }

  private mapPostcardRow(r: Record<string, unknown>): GlobalPostcard {
    return {
      postcard_id: String(r.postcard_id),
      author_uid_hash: String(r.author_uid_hash),
      author_nickname: String(r.author_nickname),
      region_code: r.region_code as RegionCode,
      flag_code: String(r.flag_code),
      city_name: String(r.city_name),
      pony_skin_snapshot: r.pony_skin_snapshot as GlobalPostcard['pony_skin_snapshot'],
      steps_count: Number(r.steps_count),
      image_url: String(r.image_url),
      caption_template_id: String(r.caption_template_id),
      audit_status_cn: r.audit_status_cn as GlobalPostcard['audit_status_cn'],
      audit_status_global: r.audit_status_global as GlobalPostcard['audit_status_global'],
      sticker_counts_json: (r.sticker_counts_json ?? {}) as Record<string, number>,
      grass_count: Number(r.grass_count),
      is_kol_post: Boolean(r.is_kol_post),
      squad_id: r.squad_id ? String(r.squad_id) : null,
      created_at: new Date(String(r.created_at)).toISOString(),
    };
  }

  private mapKolRow(r: Record<string, unknown>): KolAttribution {
    return {
      kol_id: String(r.kol_id),
      user_id: String(r.user_id),
      squad_name: String(r.squad_name),
      invite_code: String(r.invite_code),
      mall_coupon_code: String(r.mall_coupon_code),
      member_count: Number(r.member_count),
      qualified_member_count: Number(r.qualified_member_count),
      sample_claimed_count: Number(r.sample_claimed_count),
      fullsize_orders_count: Number(r.fullsize_orders_count),
      monthly_gmv_rmb: Number(r.monthly_gmv_rmb),
      commission_rate: Number(r.commission_rate),
      settled_amount: Number(r.settled_amount),
    };
  }
}
