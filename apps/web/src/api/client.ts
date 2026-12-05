import type {
  ComplianceStatus,
  EquippedSkin,
  ExchangeItem,
  GlobalPostcard,
  HealthSource,
  KocDashboardData,
  KolAttribution,
  PlazaFeedTab,
  PointsLedger,
  Pony,
  PublicUserProfile,
  RaceReplayData,
  RegionCode,
  RelationType,
  SkinOutfitSet,
  SquadBoardResponse,
  StableOverviewResponse,
  TeamDefinition,
  WeeklyRace,
} from '@pony-run/shared';
import type { PresetSticker } from '@pony-run/shared';

export interface BootstrapMeta {
  skins: SkinOutfitSet[];
  stickers: PresetSticker[];
  teams: TeamDefinition[];
  exchangeCatalog: ExchangeItem[];
  scenePresets: { id: string; label: string; url: string }[];
  demoAccounts: { user_id: string; label: string }[];
  compliance: ComplianceStatus;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(
  path: string,
  userId: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      'content-type': 'application/json',
      'x-user-id': userId,
      ...(init.headers ?? {}),
    },
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiClientError(
      res.status,
      String(payload.error ?? 'API_ERROR'),
      String(payload.message ?? '请求失败'),
    );
  }
  return payload as T;
}

export const api = {
  getBootstrapMeta: (userId: string) =>
    requestJson<BootstrapMeta>('/api/bootstrap/meta', userId),

  switchDemoUser: (userId: string) =>
    requestJson<{ user: PublicUserProfile }>('/api/auth/switch-demo', userId, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    }),

  grantCrossBorderConsent: (userId: string) =>
    requestJson<{ user: PublicUserProfile }>('/api/me/consent', userId, {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  updatePreferences: (userId: string, thursdayNudgeEnabled: boolean) =>
    requestJson<{ user: PublicUserProfile }>('/api/me/preferences', userId, {
      method: 'PATCH',
      body: JSON.stringify({ thursday_nudge_enabled: thursdayNudgeEnabled }),
    }),

  // Tab 1: Stable
  getStableOverview: (userId: string) =>
    requestJson<StableOverviewResponse>('/api/stable', userId),

  syncSteps: (userId: string, rawSteps: number, source: HealthSource = 'healthkit') =>
    requestJson<{
      overview: StableOverviewResponse;
      deltaEffective: number;
      deltaExcessCoins: number;
    }>('/api/steps/sync', userId, {
      method: 'POST',
      body: JSON.stringify({ rawSteps, source }),
    }),

  claimBox: (userId: string, boxKey: 'morning' | 'noon' | 'evening') =>
    requestJson<{
      claimed: { label: string; coins: number; hay: number };
      overview: StableOverviewResponse;
    }>('/api/stable/claim-box', userId, {
      method: 'POST',
      body: JSON.stringify({ boxKey }),
    }),

  activateRestDay: (userId: string) =>
    requestJson<{ message: string; overview: StableOverviewResponse }>(
      '/api/stable/rest-day',
      userId,
      { method: 'POST', body: JSON.stringify({}) },
    ),

  equipSkin: (userId: string, skin: Partial<EquippedSkin>) =>
    requestJson<{ pony: Pony }>('/api/pony/equip', userId, {
      method: 'POST',
      body: JSON.stringify(skin),
    }),

  unlockSkinSet: (userId: string, setId: string) =>
    requestJson<{ pony: Pony; user: PublicUserProfile; unlockedNow: boolean }>(
      '/api/pony/unlock-skin',
      userId,
      { method: 'POST', body: JSON.stringify({ setId }) },
    ),

  renamePony: (userId: string, ponyName: string) =>
    requestJson<{ pony: Pony }>('/api/pony/name', userId, {
      method: 'PATCH',
      body: JSON.stringify({ ponyName }),
    }),

  getPointsLedger: (userId: string) =>
    requestJson<{ entries: PointsLedger[] }>('/api/points/ledger', userId),

  claimRewardAd: (userId: string) =>
    requestJson<{ bonusCoins: number; pony: Pony; message: string }>(
      '/api/stable/reward-ad',
      userId,
      { method: 'POST', body: JSON.stringify({}) },
    ),

  // Tab 2: Plaza
  getPlazaFeed: (userId: string, tab: PlazaFeedTab, viewerRegion: RegionCode = 'CN') =>
    requestJson<{
      tab: PlazaFeedTab;
      singleZoneMode: boolean;
      followedHashes: string[];
      items: GlobalPostcard[];
    }>(`/api/plaza/feed?tab=${tab}&viewerRegion=${viewerRegion}`, userId),

  createPostcard: (
    userId: string,
    payload: {
      steps_count: number;
      image_url: string;
      caption_template_id: string;
      pony_skin_snapshot: EquippedSkin;
      is_kol_post?: boolean;
      squad_id?: string | null;
    },
  ) =>
    requestJson<{ postcard: GlobalPostcard; auditNotice: string }>(
      '/api/plaza/postcards',
      userId,
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  sendSticker: (userId: string, postcardId: string, stickerId: string) =>
    requestJson<{ postcard: GlobalPostcard }>(
      `/api/plaza/postcards/${postcardId}/sticker`,
      userId,
      { method: 'POST', body: JSON.stringify({ stickerId }) },
    ),

  sendGrass: (userId: string, postcardId: string) =>
    requestJson<{ postcard: GlobalPostcard; lightNotice: string }>(
      `/api/plaza/postcards/${postcardId}/grass`,
      userId,
      { method: 'POST', body: JSON.stringify({}) },
    ),

  addRelation: (
    userId: string,
    targetUidHash: string,
    relationType: RelationType,
  ) =>
    requestJson<{ relation: { relation_id: string } }>('/api/plaza/relations', userId, {
      method: 'POST',
      body: JSON.stringify({ target_uid_hash: targetUidHash, relation_type: relationType }),
    }),

  // Tab 3: Races, Badges & Exchange
  getCurrentRace: (userId: string) =>
    requestJson<{
      race: WeeklyRace;
      goalSteps: number;
      rewardPoints: number;
      pointsBalance: number;
    }>('/api/races/current', userId),

  settleRace: (userId: string) =>
    requestJson<{
      alreadySettled: boolean;
      race: WeeklyRace;
      pointsBalance: number;
      replay: RaceReplayData;
    }>('/api/races/settle', userId, { method: 'POST', body: JSON.stringify({}) }),

  getRaceReplay: (userId: string, weekId: string) =>
    requestJson<RaceReplayData>(`/api/races/replay/${weekId}`, userId),

  getSquadBoard: (userId: string) =>
    requestJson<SquadBoardResponse>('/api/races/squad-board', userId),

  sendGentleNudge: (userId: string, message: string) =>
    requestJson<{ sent: boolean; message: string }>('/api/races/nudge', userId, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  claimBadge: (userId: string, badgeId: string) =>
    requestJson<{ alreadyClaimed: boolean; pony: Pony; pointsBalance: number }>(
      `/api/races/badges/${badgeId}/claim`,
      userId,
      { method: 'POST', body: JSON.stringify({}) },
    ),

  redeemExchange: (userId: string, itemId: string, postagePaid: boolean) =>
    requestJson<{
      redeemed: ExchangeItem;
      redeemCode: string;
      pointsBalance: number;
      restDaysLeft: number;
      mallJump: {
        app_id: string;
        path: string;
        redeem_code: string;
        kol_coupon_code: string | null;
        postage_rmb: number;
        mall_notice: string;
      } | null;
    }>('/api/exchange/redeem', userId, {
      method: 'POST',
      body: JSON.stringify({ itemId, postagePaid }),
    }),

  // Tab 4: Space & KOC & Compliance
  getSpaceProfile: (userId: string) =>
    requestJson<{
      user: PublicUserProfile;
      pony: Pony;
      badges: Array<{
        badge_id: string;
        title: string;
        subtitle: string;
        theme_city: string;
        goal_steps: number;
        reward_points: number;
        gradient: [string, string];
        icon: string;
        physical_medal_price_rmb: number;
        physical_medal_name: string;
        unlocked: boolean;
      }>;
      myPostcards: GlobalPostcard[];
      pointsLedger: PointsLedger[];
      boundSquad: { kol_id: string; squad_name: string; invite_code: string } | null;
    }>('/api/space/profile', userId),

  getKocDashboard: (userId: string) =>
    requestJson<KocDashboardData>('/api/koc/dashboard', userId),

  createKocSquad: (userId: string, squadName: string) =>
    requestJson<{ attribution: KolAttribution }>('/api/koc/squads', userId, {
      method: 'POST',
      body: JSON.stringify({ squad_name: squadName }),
    }),

  joinKocSquad: (userId: string, inviteCode: string) =>
    requestJson<{ joinedSquad: KolAttribution; user: PublicUserProfile }>(
      '/api/koc/join-squad',
      userId,
      { method: 'POST', body: JSON.stringify({ invite_code: inviteCode }) },
    ),

  simulateRepurchase: (userId: string, orderAmountRmb = 399) =>
    requestJson<{
      orderAmountRmb: number;
      baseCommission: number;
      tierDelta: number;
      attribution: KolAttribution;
    }>('/api/koc/simulate-repurchase', userId, {
      method: 'POST',
      body: JSON.stringify({ order_amount_rmb: orderAmountRmb }),
    }),

  getComplianceStatus: (userId: string) =>
    requestJson<ComplianceStatus>('/api/compliance/status', userId),

  toggleSingleZoneMode: (userId: string, enabled: boolean) =>
    requestJson<ComplianceStatus>('/api/compliance/single-zone-toggle', userId, {
      method: 'POST',
      body: JSON.stringify({ enabled }),
    }),
};
