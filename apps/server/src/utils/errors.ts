import { hashUid } from '../db/seed.js';
import type { PublicUserProfile, UserLocal } from '@pony-run/shared';

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(code: string, message: string, statusCode = 400) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
  }
}

export function toPublicUserProfile(user: UserLocal): PublicUserProfile {
  return {
    user_id: user.user_id,
    uid_hash: hashUid(user.user_id),
    region_code: user.region_code,
    nickname: user.nickname,
    city_name: user.city_name,
    flag_code: user.flag_code,
    team_code: user.team_code,
    streak_days: user.streak_days,
    rest_days_left: user.rest_days_left,
    cross_border_consent_at: user.cross_border_consent_at,
    thursday_nudge_enabled: user.thursday_nudge_enabled,
    is_koc: user.is_koc,
    points_balance: user.points_balance,
    inviter_kol_id: user.inviter_kol_id,
  };
}
