export type RegionCode = 'CN' | 'GLOBAL';
export type SupportedLocale = 'zh-CN' | 'en' | 'ja' | 'ko';
export type AuditStatus = 'pending' | 'approved' | 'rejected';
export type RelationType = 'follow' | 'buddy' | 'kol_squad';
export type HealthSource = 'healthkit' | 'health_connect' | 'pedometer' | 'manual_demo';
export type PlazaFeedTab = 'global' | 'city' | 'buddy' | 'kol';
export type SkinSlot = 'coat' | 'mane' | 'saddle' | 'accessory' | 'background';

/**
 * 统一底马换装配置（严格禁止包含任何竞技/速度/耐力属性字段）
 */
export interface EquippedSkin {
  coat: string;
  mane: string;
  saddle: string;
  accessory: string;
  background: string;
}

/**
 * 1. users_local —— 核心个人表（严禁进入跨境网关的字段：phone_hash, wechat_openid, inviter_kol_id）
 */
export interface UserLocal {
  user_id: string;
  region_code: RegionCode;
  phone_hash: string | null;
  wechat_openid: string | null;
  nickname: string;
  avatar_pony_id: string;
  city_name: string;
  flag_code: string;
  team_code: string;
  inviter_kol_id: string | null;
  streak_days: number;
  rest_days_left: number;
  cross_border_consent_at: string | null;
  thursday_nudge_enabled: boolean;
  is_koc: boolean;
  points_balance: number;
  created_at: string;
}

/**
 * 2. ponies —— 统一底马表（皮肤无任何属性字段）
 */
export interface Pony {
  pony_id: string;
  user_id: string;
  pony_name: string;
  equipped_skin_json: EquippedSkin;
  unlocked_skin_ids: string[];
  weekly_stamina: number;
  fashion_coins: number;
  hay_count: number;
  showcase_badge_ids: string[];
}

/**
 * 3. daily_steps —— 每日步数表（有效步数硬封顶 12,000）
 */
export interface DailySteps {
  log_id: string;
  user_id: string;
  date: string; // YYYY-MM-DD
  raw_steps: number;
  effective_steps: number; // <= 12000
  excess_coins_awarded: number;
  boxes_claimed_mask: number; // bitmask: 1=morning, 2=noon, 4=evening
  is_rest_day: boolean;
  source: HealthSource;
  synced_at: string;
}

/**
 * 4. weekly_races —— 周赛结算表
 */
export interface WeeklyRace {
  week_id: string; // e.g. 2026-W49
  user_id: string;
  team_code: string;
  weekly_total_steps: number;
  is_qualified: boolean; // >= 35000
  earned_points: number; // 2500 when qualified
  replay_seed: string;
  settled_at: string | null;
}

/**
 * 5. global_postcards —— 全球最小化脱敏步数明信片表
 */
export interface GlobalPostcard {
  postcard_id: string;
  author_uid_hash: string;
  author_nickname: string;
  region_code: RegionCode;
  flag_code: string;
  city_name: string;
  pony_skin_snapshot: EquippedSkin;
  steps_count: number;
  image_url: string;
  caption_template_id: string;
  audit_status_cn: AuditStatus;
  audit_status_global: AuditStatus;
  sticker_counts_json: Record<string, number>;
  grass_count: number;
  is_kol_post?: boolean;
  squad_id?: string | null;
  created_at: string;
}

/**
 * 6. buddy_relations —— 无私信轻关系表
 */
export interface BuddyRelation {
  relation_id: string;
  user_id: string;
  target_uid_hash: string;
  relation_type: RelationType;
  squad_id: string | null;
  created_at: string;
}

/**
 * 7. points_ledger —— 积分账本表
 */
export type PointsSourceType =
  | 'weekly_race'
  | 'exchange_sample'
  | 'exchange_box'
  | 'exchange_virtual'
  | 'badge_bonus';

export interface PointsLedger {
  ledger_id: string;
  user_id: string;
  delta_points: number;
  source_type: PointsSourceType;
  redeem_code: string | null;
  description: string;
  created_at: string;
}

/**
 * 8. kol_attribution —— KOC 三层分佣归因表
 */
export interface KolAttribution {
  kol_id: string;
  user_id: string;
  squad_name: string;
  invite_code: string;
  mall_coupon_code: string;
  member_count: number;
  qualified_member_count: number;
  sample_claimed_count: number;
  fullsize_orders_count: number;
  monthly_gmv_rmb: number;
  commission_rate: number; // 默认 0.35
  settled_amount: number; // 累计分佣（拉新补贴 + 正装复购分佣 + 阶梯返点）
}

export interface TeamStanding {
  team_code: string;
  team_name: string;
  region_code: RegionCode;
  flag_code: string;
  total_steps: number;
  member_count: number;
  rank: number;
}

export interface StableOverviewResponse {
  user: PublicUserProfile;
  pony: Pony;
  today: DailySteps;
  emotionBubble: string;
  weeklyProgress: {
    week_id: string;
    weekly_total_steps: number;
    goal_steps: number;
    is_qualified: boolean;
    settled_at: string | null;
  };
  teamTug: {
    singleZoneMode: boolean;
    myTeam: TeamStanding;
    rivalTeam: TeamStanding;
    topTeams: TeamStanding[];
  };
}

export interface PublicUserProfile {
  user_id: string;
  uid_hash: string;
  region_code: RegionCode;
  nickname: string;
  city_name: string;
  flag_code: string;
  team_code: string;
  streak_days: number;
  rest_days_left: number;
  cross_border_consent_at: string | null;
  thursday_nudge_enabled: boolean;
  is_koc: boolean;
  points_balance: number;
  inviter_kol_id: string | null;
}

export interface RaceParticipant {
  uid_hash: string;
  nickname: string;
  city_name: string;
  flag_code: string;
  skin: EquippedSkin;
  isSelf: boolean;
  weeklySteps: number;
  finishRank: number;
  finishTimeSec: number;
  /** 12个分段累计进度（0..1），用于 24 秒确定性动画插值 */
  keyframes: number[];
}

export interface RaceReplayData {
  week_id: string;
  replay_seed: string;
  duration_sec: number;
  self_rank: number;
  team_contribution_steps: number;
  earned_points: number;
  participants: RaceParticipant[];
}

export interface SquadMemberGap {
  uid_hash: string;
  nickname: string;
  city_name: string;
  flag_code: string;
  weekly_steps: number;
  gap_to_goal: number;
  is_qualified: boolean;
}

export interface SquadBoardResponse {
  squad_name: string | null;
  thursday_nudge_enabled: boolean;
  gentle_reminder_templates: { id: string; text: string }[];
  members: SquadMemberGap[];
}

export type ExchangeTier = 'virtual' | 'low_physical' | 'high_physical';

export interface ExchangeItem {
  id: string;
  tier: ExchangeTier;
  title: string;
  subtitle: string;
  cost_points: number;
  cost_fashion_coins?: number;
  postage_rmb?: number;
  requires_mall_jump: boolean;
  badge_tag: string;
  skin_id?: string;
  extra_rest_days?: number;
  is_fullsize_free?: boolean;
}

export interface ComplianceStatus {
  single_zone_mode: boolean;
  annual_outbound_user_count: number;
  alert_threshold: number;
  hard_limit: number;
  near_threshold: boolean;
  cn_database_isolated: boolean;
  global_gateway_enabled: boolean;
  pending_cn_audit_count: number;
}

export interface KocDashboardData {
  attribution: KolAttribution;
  weekly_completion_rate: number;
  subsidy_earned_rmb: number;
  repurchase_commission_rmb: number;
  tier_bonus_rmb: number;
  tier_bonus_rate: number;
  recent_events: {
    id: string;
    type: 'sample_claim' | 'fullsize_repurchase';
    member_nickname: string;
    amount_rmb: number;
    commission_rmb: number;
    created_at: string;
  }[];
}
