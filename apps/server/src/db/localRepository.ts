import fs from 'node:fs';
import path from 'node:path';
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
import type { GatewayConfigState, KocEventLog, PonyRepository } from './repository.js';
import { createInitialSeedData, type SeedDataset } from './seed.js';

export interface LocalRepositoryOptions {
  dataFilePath?: string;
  persist?: boolean;
  singleZoneModeDefault?: boolean;
}

export class LocalRepository implements PonyRepository {
  private state: SeedDataset;
  private readonly persist: boolean;
  private readonly dataFilePath: string;

  constructor(options: LocalRepositoryOptions = {}) {
    this.persist = options.persist ?? false;
    this.dataFilePath =
      options.dataFilePath ?? path.resolve(process.cwd(), '.data', 'pony-run-db.json');

    if (this.persist && fs.existsSync(this.dataFilePath)) {
      const raw = fs.readFileSync(this.dataFilePath, 'utf8');
      this.state = JSON.parse(raw) as SeedDataset;
    } else {
      this.state = createInitialSeedData();
      if (options.singleZoneModeDefault !== undefined) {
        this.state.gatewayConfig.single_zone_mode = options.singleZoneModeDefault;
      }
      this.flush();
    }
  }

  private flush(): void {
    if (!this.persist) return;
    fs.mkdirSync(path.dirname(this.dataFilePath), { recursive: true });
    fs.writeFileSync(this.dataFilePath, JSON.stringify(this.state, null, 2), 'utf8');
  }

  async getUserById(userId: string): Promise<UserLocal | null> {
    const found = this.state.users.find((u) => u.user_id === userId);
    return found ? structuredClone(found) : null;
  }

  async getUserByOpenId(openid: string): Promise<UserLocal | null> {
    const found = this.state.users.find((u) => u.wechat_openid === openid);
    return found ? structuredClone(found) : null;
  }

  async getAllUsers(): Promise<UserLocal[]> {
    return structuredClone(this.state.users);
  }

  async saveUser(user: UserLocal): Promise<void> {
    const idx = this.state.users.findIndex((u) => u.user_id === user.user_id);
    if (idx >= 0) {
      this.state.users[idx] = structuredClone(user);
    } else {
      this.state.users.push(structuredClone(user));
    }
    this.flush();
  }

  async getPonyByUserId(userId: string): Promise<Pony | null> {
    const found = this.state.ponies.find((p) => p.user_id === userId);
    return found ? structuredClone(found) : null;
  }

  async savePony(pony: Pony): Promise<void> {
    const idx = this.state.ponies.findIndex((p) => p.pony_id === pony.pony_id);
    if (idx >= 0) {
      this.state.ponies[idx] = structuredClone(pony);
    } else {
      this.state.ponies.push(structuredClone(pony));
    }
    this.flush();
  }

  async getDailySteps(userId: string, date: string): Promise<DailySteps | null> {
    const found = this.state.dailySteps.find((d) => d.user_id === userId && d.date === date);
    return found ? structuredClone(found) : null;
  }

  async listDailySteps(userId: string): Promise<DailySteps[]> {
    return structuredClone(
      this.state.dailySteps
        .filter((d) => d.user_id === userId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    );
  }

  async saveDailySteps(record: DailySteps): Promise<void> {
    const idx = this.state.dailySteps.findIndex(
      (d) => d.user_id === record.user_id && d.date === record.date,
    );
    if (idx >= 0) {
      this.state.dailySteps[idx] = structuredClone(record);
    } else {
      this.state.dailySteps.push(structuredClone(record));
    }
    this.flush();
  }

  async getWeeklyRace(weekId: string, userId: string): Promise<WeeklyRace | null> {
    const found = this.state.weeklyRaces.find(
      (r) => r.week_id === weekId && r.user_id === userId,
    );
    return found ? structuredClone(found) : null;
  }

  async listWeeklyRacesByWeek(weekId: string): Promise<WeeklyRace[]> {
    return structuredClone(this.state.weeklyRaces.filter((r) => r.week_id === weekId));
  }

  async saveWeeklyRace(race: WeeklyRace): Promise<void> {
    const idx = this.state.weeklyRaces.findIndex(
      (r) => r.week_id === race.week_id && r.user_id === race.user_id,
    );
    if (idx >= 0) {
      this.state.weeklyRaces[idx] = structuredClone(race);
    } else {
      this.state.weeklyRaces.push(structuredClone(race));
    }
    this.flush();
  }

  async incrementTeamSteps(teamCode: string, deltaSteps: number): Promise<void> {
    if (deltaSteps === 0) return;
    const team = this.state.teamStandings.find((t) => t.team_code === teamCode);
    if (team) {
      team.total_steps = Math.max(0, team.total_steps + deltaSteps);
      this.flush();
    }
  }

  async listTeamStandings(singleZoneMode: boolean): Promise<TeamStanding[]> {
    const filtered = this.state.teamStandings
      .filter((t) => (!singleZoneMode ? true : t.region_code === 'CN'))
      .sort((a, b) => b.total_steps - a.total_steps)
      .map((t, index) => ({ ...structuredClone(t), rank: index + 1 }));
    return filtered;
  }

  async listPostcards(): Promise<GlobalPostcard[]> {
    return structuredClone(
      [...this.state.postcards].sort((a, b) => b.created_at.localeCompare(a.created_at)),
    );
  }

  async getPostcardById(postcardId: string): Promise<GlobalPostcard | null> {
    const found = this.state.postcards.find((p) => p.postcard_id === postcardId);
    return found ? structuredClone(found) : null;
  }

  async savePostcard(postcard: GlobalPostcard): Promise<void> {
    const idx = this.state.postcards.findIndex((p) => p.postcard_id === postcard.postcard_id);
    if (idx >= 0) {
      this.state.postcards[idx] = structuredClone(postcard);
    } else {
      this.state.postcards.unshift(structuredClone(postcard));
    }
    this.flush();
  }

  async listRelationsByUser(userId: string): Promise<BuddyRelation[]> {
    return structuredClone(this.state.relations.filter((r) => r.user_id === userId));
  }

  async listRelationsBySquad(squadId: string): Promise<BuddyRelation[]> {
    return structuredClone(this.state.relations.filter((r) => r.squad_id === squadId));
  }

  async saveRelation(relation: BuddyRelation): Promise<void> {
    const exists = this.state.relations.some(
      (r) =>
        r.user_id === relation.user_id &&
        r.target_uid_hash === relation.target_uid_hash &&
        r.relation_type === relation.relation_type,
    );
    if (!exists) {
      this.state.relations.push(structuredClone(relation));
      this.flush();
    }
  }

  async listPointsLedger(userId: string): Promise<PointsLedger[]> {
    return structuredClone(
      this.state.pointsLedger
        .filter((l) => l.user_id === userId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    );
  }

  async appendPointsLedger(entry: PointsLedger): Promise<void> {
    this.state.pointsLedger.unshift(structuredClone(entry));
    this.flush();
  }

  async getKolById(kolId: string): Promise<KolAttribution | null> {
    const found = this.state.kols.find((k) => k.kol_id === kolId);
    return found ? structuredClone(found) : null;
  }

  async getKolByUserId(userId: string): Promise<KolAttribution | null> {
    const found = this.state.kols.find((k) => k.user_id === userId);
    return found ? structuredClone(found) : null;
  }

  async getKolByInviteCode(code: string): Promise<KolAttribution | null> {
    const normalized = code.trim().toUpperCase();
    const found = this.state.kols.find((k) => k.invite_code.toUpperCase() === normalized);
    return found ? structuredClone(found) : null;
  }

  async listAllKols(): Promise<KolAttribution[]> {
    return structuredClone(this.state.kols);
  }

  async saveKol(kol: KolAttribution): Promise<void> {
    const idx = this.state.kols.findIndex((k) => k.kol_id === kol.kol_id);
    if (idx >= 0) {
      this.state.kols[idx] = structuredClone(kol);
    } else {
      this.state.kols.push(structuredClone(kol));
    }
    this.flush();
  }

  async listKocEvents(kolId: string): Promise<KocEventLog[]> {
    return structuredClone(
      this.state.kocEvents
        .filter((e) => e.kol_id === kolId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    );
  }

  async appendKocEvent(event: KocEventLog): Promise<void> {
    this.state.kocEvents.unshift(structuredClone(event));
    this.flush();
  }

  async getGatewayConfig(): Promise<GatewayConfigState> {
    return structuredClone(this.state.gatewayConfig);
  }

  async saveGatewayConfig(config: GatewayConfigState): Promise<void> {
    this.state.gatewayConfig = structuredClone(config);
    this.flush();
  }

  async recordOutboundExporter(uidHash: string, regionCode: RegionCode): Promise<void> {
    if (regionCode !== 'CN') return;
    if (!this.state.gatewayConfig.outbound_exporter_hashes.includes(uidHash)) {
      this.state.gatewayConfig.outbound_exporter_hashes.push(uidHash);
      this.state.gatewayConfig.annual_outbound_user_count += 1;
      this.flush();
    }
  }
}
