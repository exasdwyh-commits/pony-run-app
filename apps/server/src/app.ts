import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  EXCHANGE_CATALOG,
  PONY_SKIN_SETS,
  PRESET_STICKERS,
  TEAM_CATALOG,
  type PlazaFeedTab,
  type RegionCode,
} from '@pony-run/shared';
import { createWeChatAdapter, type WeChatAdapter } from './adapters/wechat.js';
import { buildComplianceStatus, ComplianceError } from './compliance/gateway.js';
import {
  createImageModerationProvider,
  type ImageModerationProvider,
} from './compliance/imageAudit.js';
import { loadConfig, type ServerConfig } from './config/env.js';
import { LocalRepository } from './db/localRepository.js';
import type { PonyRepository } from './db/repository.js';
import { SCENE_ILLUSTRATIONS } from './db/seedImages.js';
import { PlazaService } from './services/plazaService.js';
import { RaceService } from './services/raceService.js';
import { SpaceService } from './services/spaceService.js';
import { StableService } from './services/stableService.js';
import {
  createAdminGuard,
  createRateLimiter,
  resolveRequestUserId,
  signSessionToken,
} from './middleware/security.js';
import { AppError, toPublicUserProfile } from './utils/errors.js';

export interface AppDependencies {
  repo?: PonyRepository;
  config?: ServerConfig;
  wechat?: WeChatAdapter;
  moderator?: ImageModerationProvider;
}

export function createApp(deps: AppDependencies = {}) {
  const config = deps.config ?? loadConfig();
  const repo =
    deps.repo ??
    new LocalRepository({
      persist: !config.isTest,
      singleZoneModeDefault: config.singleZoneModeDefault,
    });
  const wechat = deps.wechat ?? createWeChatAdapter(config);
  const moderator = deps.moderator ?? createImageModerationProvider(config);

  const stableService = new StableService(repo);
  const plazaService = new PlazaService(repo, moderator);
  const raceService = new RaceService(repo, wechat);
  const spaceService = new SpaceService(repo);

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '4mb' }));
  app.use(createRateLimiter(config));
  const adminGuard = createAdminGuard(config);

  const getActiveUserId = (req: Request): string =>
    resolveRequestUserId(req, config.sessionSecret);

  const asyncHandler =
    (fn: (req: Request, res: Response) => Promise<void>) =>
    (req: Request, res: Response, next: NextFunction) => {
      Promise.resolve(fn(req, res)).catch(next);
    };

  // Healthcheck & Catalog Metadata
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'pony-run-server',
      region: config.regionCode,
      storageMode: config.storageMode,
      wechatMode: config.wechatAppId && config.wechatAppSecret ? 'live' : 'mock',
      imageAuditMode: config.imageAuditWebhookUrl ? 'cloud' : 'deterministic',
    });
  });

  app.get(
    '/api/bootstrap/meta',
    asyncHandler(async (_req, res) => {
      const compliance = await buildComplianceStatus(repo, config);
      res.json({
        skins: PONY_SKIN_SETS,
        stickers: PRESET_STICKERS,
        teams: TEAM_CATALOG,
        exchangeCatalog: EXCHANGE_CATALOG,
        scenePresets: [
          { id: 'shanghai_sycamore', label: '上海梧桐绿道', url: SCENE_ILLUSTRATIONS.shanghaiSycamore },
          { id: 'chengdu_tea', label: '成都元气早茶', url: SCENE_ILLUSTRATIONS.chengduTeaBreakfast },
          { id: 'hangzhou_lake', label: '西湖晨雾步道', url: SCENE_ILLUSTRATIONS.hangzhouWestLake },
          { id: 'tokyo_sakura', label: '河堤樱花散步', url: SCENE_ILLUSTRATIONS.tokyoSakuraRiver },
        ],
        demoAccounts: [
          { user_id: 'u_cn_mom_01', label: '林小满（宝妈用户 · 上海）' },
          { user_id: 'u_cn_koc_01', label: '苏小雅（认证KOC团长 · 成都）' },
        ],
        compliance,
      });
    }),
  );

  // Auth & User Preferences
  app.post(
    '/api/auth/wechat',
    asyncHandler(async (req, res) => {
      const body = z.object({ code: z.string().default('mom') }).parse(req.body ?? {});
      const wx = await wechat.loginWithCode(body.code);
      let user = await repo.getUserByOpenId(wx.openid);
      if (!user) {
        const targetId = body.code === 'koc' ? 'u_cn_koc_01' : 'u_cn_mom_01';
        user = await repo.getUserById(targetId);
      }
      if (!user) throw new AppError('USER_NOT_FOUND', '登录用户不存在', 404);
      res.json({
        token: signSessionToken(user.user_id, config.sessionSecret),
        user: toPublicUserProfile(user),
      });
    }),
  );

  app.post(
    '/api/auth/switch-demo',
    asyncHandler(async (req, res) => {
      const body = z.object({ userId: z.string().min(1) }).parse(req.body ?? {});
      const user = await repo.getUserById(body.userId);
      if (!user) throw new AppError('USER_NOT_FOUND', '演示账号不存在', 404);
      res.json({ user: toPublicUserProfile(user) });
    }),
  );

  app.get(
    '/api/me',
    asyncHandler(async (req, res) => {
      const user = await repo.getUserById(getActiveUserId(req));
      if (!user) throw new AppError('USER_NOT_FOUND', '用户不存在', 404);
      res.json({ user: toPublicUserProfile(user) });
    }),
  );

  app.post(
    '/api/me/consent',
    asyncHandler(async (req, res) => {
      const user = await repo.getUserById(getActiveUserId(req));
      if (!user) throw new AppError('USER_NOT_FOUND', '用户不存在', 404);
      user.cross_border_consent_at = new Date().toISOString();
      await repo.saveUser(user);
      res.json({ user: toPublicUserProfile(user) });
    }),
  );

  app.patch(
    '/api/me/preferences',
    asyncHandler(async (req, res) => {
      const body = z
        .object({ thursday_nudge_enabled: z.boolean() })
        .parse(req.body ?? {});
      const user = await repo.getUserById(getActiveUserId(req));
      if (!user) throw new AppError('USER_NOT_FOUND', '用户不存在', 404);
      user.thursday_nudge_enabled = body.thursday_nudge_enabled;
      await repo.saveUser(user);
      res.json({ user: toPublicUserProfile(user) });
    }),
  );

  // Tab 1: Stable & Steps
  app.get(
    '/api/stable',
    asyncHandler(async (req, res) => {
      const overview = await stableService.getOverview(getActiveUserId(req));
      res.json(overview);
    }),
  );

  app.post(
    '/api/steps/sync',
    asyncHandler(async (req, res) => {
      const body = z
        .object({
          rawSteps: z.number().int().min(0).max(200_000),
          source: z
            .enum(['healthkit', 'health_connect', 'pedometer', 'manual_demo'])
            .default('healthkit'),
          date: z.string().optional(),
        })
        .parse(req.body ?? {});
      const result = await stableService.syncSteps(
        getActiveUserId(req),
        body.rawSteps,
        body.source,
        body.date,
      );
      res.json(result);
    }),
  );

  app.post(
    '/api/stable/claim-box',
    asyncHandler(async (req, res) => {
      const body = z
        .object({
          boxKey: z.enum(['morning', 'noon', 'evening']),
          date: z.string().optional(),
        })
        .parse(req.body ?? {});
      const result = await stableService.claimBox(
        getActiveUserId(req),
        body.boxKey,
        body.date,
      );
      res.json(result);
    }),
  );

  app.post(
    '/api/stable/rest-day',
    asyncHandler(async (req, res) => {
      const result = await stableService.activateRestDay(getActiveUserId(req));
      res.json(result);
    }),
  );

  app.post(
    '/api/pony/equip',
    asyncHandler(async (req, res) => {
      const body = z.record(z.unknown()).parse(req.body ?? {});
      const result = await stableService.equipSkin(getActiveUserId(req), body);
      res.json(result);
    }),
  );

  app.post(
    '/api/pony/unlock-skin',
    asyncHandler(async (req, res) => {
      const body = z.object({ setId: z.string().min(1) }).parse(req.body ?? {});
      const result = await stableService.unlockSkinSet(getActiveUserId(req), body.setId);
      res.json(result);
    }),
  );

  app.patch(
    '/api/pony/name',
    asyncHandler(async (req, res) => {
      const body = z.object({ ponyName: z.string().min(1).max(32) }).parse(req.body ?? {});
      const result = await stableService.renamePony(getActiveUserId(req), body.ponyName);
      res.json(result);
    }),
  );

  app.post(
    '/api/stable/reward-ad',
    asyncHandler(async (req, res) => {
      const result = await stableService.claimOptionalRewardAd(getActiveUserId(req));
      res.json(result);
    }),
  );

  // Tab 2: World Plaza & Light Interactions
  app.get(
    '/api/plaza/feed',
    asyncHandler(async (req, res) => {
      const tab = (String(req.query.tab ?? 'global') as PlazaFeedTab) || 'global';
      const viewerRegion = (String(req.query.viewerRegion ?? 'CN') as RegionCode) || 'CN';
      const result = await plazaService.getFeed(getActiveUserId(req), tab, viewerRegion);
      res.json(result);
    }),
  );

  app.post(
    '/api/plaza/postcards',
    asyncHandler(async (req, res) => {
      const body = z
        .object({
          steps_count: z.number().int().min(0),
          image_url: z.string().min(1),
          caption_template_id: z.string().default('cap_commute'),
          pony_skin_snapshot: z.object({
            coat: z.string(),
            mane: z.string(),
            saddle: z.string(),
            accessory: z.string(),
            background: z.string(),
          }),
          is_kol_post: z.boolean().optional(),
          squad_id: z.string().nullable().optional(),
          // 接收可能误传的敏感字段以测试网关剥离能力
          phone_hash: z.string().optional(),
          wechat_openid: z.string().optional(),
          lat: z.number().optional(),
          lng: z.number().optional(),
          weight: z.number().optional(),
          heart_rate: z.number().optional(),
        })
        .parse(req.body ?? {});
      const result = await plazaService.createPostcard(getActiveUserId(req), body);
      res.status(201).json(result);
    }),
  );

  app.post(
    '/api/plaza/postcards/:id/sticker',
    asyncHandler(async (req, res) => {
      const body = z.object({ stickerId: z.string().min(1) }).parse(req.body ?? {});
      const result = await plazaService.sendSticker(String(req.params.id), body.stickerId);
      res.json(result);
    }),
  );

  app.post(
    '/api/plaza/postcards/:id/grass',
    asyncHandler(async (req, res) => {
      const result = await plazaService.sendGrass(
        getActiveUserId(req),
        String(req.params.id),
      );
      res.json(result);
    }),
  );

  app.post(
    '/api/plaza/postcards/:id/approve-cn',
    adminGuard,
    asyncHandler(async (req, res) => {
      const result = await plazaService.approvePostcardForCn(String(req.params.id));
      res.json(result);
    }),
  );

  app.post(
    '/api/plaza/relations',
    asyncHandler(async (req, res) => {
      const body = z
        .object({
          target_uid_hash: z.string().min(1),
          relation_type: z.enum(['follow', 'buddy', 'kol_squad']),
          squad_id: z.string().nullable().optional(),
        })
        .parse(req.body ?? {});
      const result = await plazaService.addRelation(
        getActiveUserId(req),
        body.target_uid_hash,
        body.relation_type,
        body.squad_id ?? null,
      );
      res.json(result);
    }),
  );

  // Tab 3: Weekly Race, Squad Board, Badges, Exchange
  app.get(
    '/api/races/current',
    asyncHandler(async (req, res) => {
      const result = await raceService.getCurrentRace(getActiveUserId(req));
      res.json(result);
    }),
  );

  app.post(
    '/api/races/settle',
    asyncHandler(async (req, res) => {
      const result = await raceService.settleWeeklyRace(getActiveUserId(req));
      res.json(result);
    }),
  );

  app.get(
    '/api/races/replay/:weekId',
    asyncHandler(async (req, res) => {
      const result = await raceService.getReplay(
        getActiveUserId(req),
        String(req.params.weekId),
      );
      res.json(result);
    }),
  );

  app.get(
    '/api/races/squad-board',
    asyncHandler(async (req, res) => {
      const result = await raceService.getSquadBoard(getActiveUserId(req));
      res.json(result);
    }),
  );

  app.post(
    '/api/races/nudge',
    asyncHandler(async (req, res) => {
      const body = z.object({ message: z.string().min(1) }).parse(req.body ?? {});
      const result = await raceService.sendGentleNudge(getActiveUserId(req), body.message);
      res.json(result);
    }),
  );

  app.get(
    '/api/races/badges',
    asyncHandler(async (req, res) => {
      const result = await raceService.listBadges(getActiveUserId(req));
      res.json(result);
    }),
  );

  app.post(
    '/api/races/badges/:id/claim',
    asyncHandler(async (req, res) => {
      const result = await raceService.claimBadge(
        getActiveUserId(req),
        String(req.params.id),
      );
      res.json(result);
    }),
  );

  app.get('/api/exchange/catalog', (_req, res) => {
    res.json({ items: EXCHANGE_CATALOG, fullsizeFreeRedeemAllowed: false });
  });

  app.get(
    '/api/points/ledger',
    asyncHandler(async (req, res) => {
      const entries = await repo.listPointsLedger(getActiveUserId(req));
      res.json({ entries });
    }),
  );

  app.post(
    '/api/exchange/redeem',
    asyncHandler(async (req, res) => {
      const body = z
        .object({
          itemId: z.string().min(1),
          postagePaid: z.boolean().default(false),
        })
        .parse(req.body ?? {});
      const result = await raceService.redeemExchangeItem(
        getActiveUserId(req),
        body.itemId,
        body.postagePaid,
      );
      res.json(result);
    }),
  );

  // Tab 4: Personal Space & KOC Workbench
  app.get(
    '/api/space/profile',
    asyncHandler(async (req, res) => {
      const result = await spaceService.getSpaceProfile(getActiveUserId(req));
      res.json(result);
    }),
  );

  app.get(
    '/api/koc/dashboard',
    asyncHandler(async (req, res) => {
      const result = await spaceService.getKocDashboard(getActiveUserId(req));
      res.json(result);
    }),
  );

  app.post(
    '/api/koc/squads',
    asyncHandler(async (req, res) => {
      const body = z
        .object({
          squad_name: z.string().min(2).max(60),
          invite_code: z.string().optional(),
        })
        .parse(req.body ?? {});
      const attribution = await spaceService.createSquad(
        getActiveUserId(req),
        body.squad_name,
        body.invite_code,
      );
      res.json({ attribution });
    }),
  );

  app.post(
    '/api/koc/join-squad',
    asyncHandler(async (req, res) => {
      const body = z.object({ invite_code: z.string().min(2) }).parse(req.body ?? {});
      const result = await spaceService.joinSquad(getActiveUserId(req), body.invite_code);
      res.json(result);
    }),
  );

  app.post(
    '/api/koc/simulate-repurchase',
    asyncHandler(async (req, res) => {
      const body = z
        .object({
          order_amount_rmb: z.number().min(99).max(5000).default(399),
          buyer_nickname: z.string().default('试吃转化粉丝'),
        })
        .parse(req.body ?? {});
      const result = await spaceService.simulateFullsizeRepurchase(
        getActiveUserId(req),
        body.order_amount_rmb,
        body.buyer_nickname,
      );
      res.json(result);
    }),
  );

  // Compliance Controls (Single-zone Kill Switch & Status)
  app.get(
    '/api/compliance/status',
    asyncHandler(async (_req, res) => {
      const status = await buildComplianceStatus(repo, config);
      res.json(status);
    }),
  );

  app.post(
    '/api/compliance/single-zone-toggle',
    adminGuard,
    asyncHandler(async (req, res) => {
      const body = z.object({ enabled: z.boolean() }).parse(req.body ?? {});
      const gw = await repo.getGatewayConfig();
      gw.single_zone_mode = body.enabled;
      await repo.saveGatewayConfig(gw);
      const status = await buildComplianceStatus(repo, config);
      res.json(status);
    }),
  );

  // Centralized Error Handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError || err instanceof ComplianceError) {
      res.status(err.statusCode).json({ error: err.code, message: err.message });
      return;
    }
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: err.issues[0]?.message ?? '参数校验失败' });
      return;
    }
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: '服务器内部错误' });
  });

  return { app, repo, config };
}
