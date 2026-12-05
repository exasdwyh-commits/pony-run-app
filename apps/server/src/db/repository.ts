import type {
  BuddyRelation,
  DailySteps,
  GlobalPostcard,
  KolAttribution,
  PointsLedger,
  Pony,
  RegionCode,
  TeamStanding,
  UserLocal,
  WeeklyRace,
} from '@pony-run/shared';

export interface GatewayConfigState {
  single_zone_mode: boolean;
  annual_outbound_user_count: number;
  outbound_exporter_hashes: string[];
}

export interface KocEventLog {
  id: string;
  kol_id: string;
  type: 'sample_claim' | 'fullsize_repurchase';
  member_nickname: string;
  amount_rmb: number;
  commission_rmb: number;
  created_at: string;
}

export interface PonyRepository {
  // User & Pony
  getUserById(userId: string): Promise<UserLocal | null>;
  getUserByOpenId(openid: string): Promise<UserLocal | null>;
  getAllUsers(): Promise<UserLocal[]>;
  saveUser(user: UserLocal): Promise<void>;

  getPonyByUserId(userId: string): Promise<Pony | null>;
  savePony(pony: Pony): Promise<void>;

  // Daily Steps
  getDailySteps(userId: string, date: string): Promise<DailySteps | null>;
  listDailySteps(userId: string): Promise<DailySteps[]>;
  saveDailySteps(record: DailySteps): Promise<void>;

  // Weekly Races
  getWeeklyRace(weekId: string, userId: string): Promise<WeeklyRace | null>;
  listWeeklyRacesByWeek(weekId: string): Promise<WeeklyRace[]>;
  saveWeeklyRace(race: WeeklyRace): Promise<void>;

  // Teams & ZSET Leaderboard
  incrementTeamSteps(teamCode: string, deltaSteps: number): Promise<void>;
  listTeamStandings(singleZoneMode: boolean): Promise<TeamStanding[]>;

  // Postcards (Global Gateway)
  listPostcards(): Promise<GlobalPostcard[]>;
  getPostcardById(postcardId: string): Promise<GlobalPostcard | null>;
  savePostcard(postcard: GlobalPostcard): Promise<void>;

  // Relations
  listRelationsByUser(userId: string): Promise<BuddyRelation[]>;
  listRelationsBySquad(squadId: string): Promise<BuddyRelation[]>;
  saveRelation(relation: BuddyRelation): Promise<void>;

  // Points Ledger
  listPointsLedger(userId: string): Promise<PointsLedger[]>;
  appendPointsLedger(entry: PointsLedger): Promise<void>;

  // KOC Attribution & Events
  getKolById(kolId: string): Promise<KolAttribution | null>;
  getKolByUserId(userId: string): Promise<KolAttribution | null>;
  getKolByInviteCode(code: string): Promise<KolAttribution | null>;
  listAllKols(): Promise<KolAttribution[]>;
  saveKol(kol: KolAttribution): Promise<void>;
  listKocEvents(kolId: string): Promise<KocEventLog[]>;
  appendKocEvent(event: KocEventLog): Promise<void>;

  // Gateway & Compliance Config
  getGatewayConfig(): Promise<GatewayConfigState>;
  saveGatewayConfig(config: GatewayConfigState): Promise<void>;
  recordOutboundExporter(uidHash: string, regionCode: RegionCode): Promise<void>;
}
