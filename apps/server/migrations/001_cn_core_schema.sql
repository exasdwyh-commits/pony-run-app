-- 《小马快跑》PRD v3.0 · 国内核心区 Schema（100% 锁死境内，永不出境）
-- 包含表：users_local, ponies, daily_steps, weekly_races, points_ledger, kol_attribution

CREATE TABLE IF NOT EXISTS users_local (
  user_id VARCHAR(64) PRIMARY KEY,
  region_code VARCHAR(16) NOT NULL DEFAULT 'CN' CHECK (region_code IN ('CN', 'GLOBAL')),
  phone_hash VARCHAR(128),
  wechat_openid VARCHAR(128) UNIQUE,
  nickname VARCHAR(64) NOT NULL,
  avatar_pony_id VARCHAR(64) NOT NULL,
  city_name VARCHAR(64) NOT NULL,
  flag_code VARCHAR(16) NOT NULL DEFAULT '🇨🇳',
  team_code VARCHAR(32) NOT NULL,
  inviter_kol_id VARCHAR(64),
  streak_days INTEGER NOT NULL DEFAULT 0 CHECK (streak_days >= 0),
  rest_days_left INTEGER NOT NULL DEFAULT 1 CHECK (rest_days_left >= 0),
  cross_border_consent_at TIMESTAMPTZ,
  thursday_nudge_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  is_koc BOOLEAN NOT NULL DEFAULT FALSE,
  points_balance INTEGER NOT NULL DEFAULT 0 CHECK (points_balance >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 统一底马表：严格不包含任何品种、稀有度或竞技属性字段
CREATE TABLE IF NOT EXISTS ponies (
  pony_id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users_local(user_id) ON DELETE CASCADE,
  pony_name VARCHAR(64) NOT NULL,
  equipped_skin_json JSONB NOT NULL,
  unlocked_skin_ids JSONB NOT NULL DEFAULT '["set_01_morning_oat","set_02_sycamore_autumn"]'::jsonb,
  weekly_stamina INTEGER NOT NULL DEFAULT 0 CHECK (weekly_stamina >= 0),
  fashion_coins INTEGER NOT NULL DEFAULT 0 CHECK (fashion_coins >= 0),
  hay_count INTEGER NOT NULL DEFAULT 0 CHECK (hay_count >= 0),
  showcase_badge_ids JSONB NOT NULL DEFAULT '[]'::jsonb
);

-- 每日步数表：有效步数在数据库层面硬封顶 12,000 步
CREATE TABLE IF NOT EXISTS daily_steps (
  log_id VARCHAR(96) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users_local(user_id) ON DELETE CASCADE,
  date DATE NOT NULL,
  raw_steps INTEGER NOT NULL DEFAULT 0 CHECK (raw_steps >= 0),
  effective_steps INTEGER NOT NULL DEFAULT 0 CHECK (effective_steps >= 0 AND effective_steps <= 12000),
  excess_coins_awarded INTEGER NOT NULL DEFAULT 0 CHECK (excess_coins_awarded >= 0),
  boxes_claimed_mask INTEGER NOT NULL DEFAULT 0 CHECK (boxes_claimed_mask >= 0 AND boxes_claimed_mask <= 7),
  is_rest_day BOOLEAN NOT NULL DEFAULT FALSE,
  source VARCHAR(32) NOT NULL DEFAULT 'healthkit',
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, date)
);

CREATE TABLE IF NOT EXISTS weekly_races (
  week_id VARCHAR(16) NOT NULL,
  user_id VARCHAR(64) NOT NULL REFERENCES users_local(user_id) ON DELETE CASCADE,
  team_code VARCHAR(32) NOT NULL,
  weekly_total_steps INTEGER NOT NULL DEFAULT 0 CHECK (weekly_total_steps >= 0),
  is_qualified BOOLEAN NOT NULL DEFAULT FALSE,
  earned_points INTEGER NOT NULL DEFAULT 0 CHECK (earned_points >= 0),
  replay_seed VARCHAR(64) NOT NULL,
  settled_at TIMESTAMPTZ,
  PRIMARY KEY (week_id, user_id)
);

CREATE TABLE IF NOT EXISTS points_ledger (
  ledger_id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users_local(user_id) ON DELETE CASCADE,
  delta_points INTEGER NOT NULL,
  source_type VARCHAR(32) NOT NULL CHECK (source_type IN ('weekly_race', 'exchange_sample', 'exchange_box', 'exchange_virtual', 'badge_bonus')),
  redeem_code VARCHAR(64),
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kol_attribution (
  kol_id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users_local(user_id) ON DELETE CASCADE,
  squad_name VARCHAR(96) NOT NULL,
  invite_code VARCHAR(32) NOT NULL UNIQUE,
  mall_coupon_code VARCHAR(32) NOT NULL UNIQUE,
  member_count INTEGER NOT NULL DEFAULT 1,
  qualified_member_count INTEGER NOT NULL DEFAULT 0,
  sample_claimed_count INTEGER NOT NULL DEFAULT 0,
  fullsize_orders_count INTEGER NOT NULL DEFAULT 0,
  monthly_gmv_rmb NUMERIC(12, 2) NOT NULL DEFAULT 0,
  commission_rate NUMERIC(5, 4) NOT NULL DEFAULT 0.3500,
  settled_amount NUMERIC(12, 2) NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_daily_steps_user_date ON daily_steps (user_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_points_ledger_user_created ON points_ledger (user_id, created_at DESC);
