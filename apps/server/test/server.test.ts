import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import { LocalRepository } from '../src/db/localRepository.js';

function createTestClient() {
  const repo = new LocalRepository({ persist: false });
  const { app } = createApp({ repo });
  return { client: request(app), repo };
}

describe('《小马快跑》PRD v3.0 服务端全链路核心测试', () => {
  it('enforces 12,000 daily effective step cap and idempotent sync deltas', async () => {
    const { client } = createTestClient();

    // 首次同步 15,000 步（初始种子已有 6,500 步）
    const res1 = await client
      .post('/api/steps/sync')
      .set('x-user-id', 'u_cn_mom_01')
      .send({ rawSteps: 15_000, source: 'healthkit' });

    expect(res1.status).toBe(200);
    expect(res1.body.today.raw_steps).toBe(15_000);
    expect(res1.body.today.effective_steps).toBe(12_000);
    // 超出 3,000 步 -> 3000 / 200 = 15 风尚币
    expect(res1.body.deltaExcessCoins).toBe(15);
    // 有效步数增量 = 12000 - 6500 = 5500
    expect(res1.body.deltaEffective).toBe(5_500);

    // 幂等校验：重复同步 15,000 步不重复增加周步数或风尚币
    const res2 = await client
      .post('/api/steps/sync')
      .set('x-user-id', 'u_cn_mom_01')
      .send({ rawSteps: 15_000, source: 'healthkit' });
    expect(res2.status).toBe(200);
    expect(res2.body.deltaEffective).toBe(0);
    expect(res2.body.deltaExcessCoins).toBe(0);
  });

  it('does not double-count weekly_total_steps on first sync of a new weekly race', async () => {
    const { client } = createTestClient();

    // u_cn_koc_01 初始种子无当日步数且无当前周赛记录，首次同步 4,000 步
    const before = await client.get('/api/stable').set('x-user-id', 'u_cn_koc_01');
    const prevWeekly = before.body.pony.weekly_stamina as number;

    const synced = await client
      .post('/api/steps/sync')
      .set('x-user-id', 'u_cn_koc_01')
      .send({ rawSteps: 4_000, source: 'health_connect', date: '2099-01-01' });

    expect(synced.status).toBe(200);
    expect(synced.body.deltaEffective).toBe(4_000);
    expect(synced.body.overview.pony.weekly_stamina).toBe(prevWeekly + 4_000);
    expect(synced.body.overview.weeklyProgress.weekly_total_steps).toBe(prevWeekly + 4_000);
  });

  it('supports 2k/5k/8k harvest boxes and weekly 1-time rest day', async () => {
    const { client } = createTestClient();

    // 种子中 u_cn_mom_01 已有 6500 步且已领 morning(2k)，可领 noon(5k)
    const noonRes = await client
      .post('/api/stable/claim-box')
      .set('x-user-id', 'u_cn_mom_01')
      .send({ boxKey: 'noon' });
    expect(noonRes.status).toBe(200);
    expect(noonRes.body.claimed.coins).toBe(60);

    // 重复领 noon 被拒绝
    const dupRes = await client
      .post('/api/stable/claim-box')
      .set('x-user-id', 'u_cn_mom_01')
      .send({ boxKey: 'noon' });
    expect(dupRes.status).toBe(409);

    // 启用本周 1 次免费休养日
    const rest1 = await client
      .post('/api/stable/rest-day')
      .set('x-user-id', 'u_cn_mom_01')
      .send({});
    expect(rest1.status).toBe(200);
    expect(rest1.body.overview.user.rest_days_left).toBe(0);
    expect(rest1.body.overview.today.is_rest_day).toBe(true);
  });

  it('forbids competitive stat fields and unowned skin slots on pony outfits', async () => {
    const { client } = createTestClient();

    const statRes = await client
      .post('/api/pony/equip')
      .set('x-user-id', 'u_cn_mom_01')
      .send({ coat: 'coat_oat', speedBonus: 10 });
    expect(statRes.status).toBe(400);
    expect(statRes.body.error).toBe('SKIN_ATTRIBUTES_FORBIDDEN');

    // 未解锁套装的外观部件禁止穿戴
    const lockedRes = await client
      .post('/api/pony/equip')
      .set('x-user-id', 'u_cn_mom_01')
      .send({ coat: 'coat_nonexistent_locked' });
    expect(lockedRes.status).toBe(403);
    expect(lockedRes.body.error).toBe('SKIN_NOT_UNLOCKED');

    // 支持小马改名且受反霸凌守卫约束
    const badName = await client
      .patch('/api/pony/name')
      .set('x-user-id', 'u_cn_mom_01')
      .send({ ponyName: '别拖后腿胖马' });
    expect(badName.status).toBe(400);
    expect(badName.body.error).toBe('ANTI_BULLYING_VIOLATION');

    const okName = await client
      .patch('/api/pony/name')
      .set('x-user-id', 'u_cn_mom_01')
      .send({ ponyName: '晨露小马' });
    expect(okName.status).toBe(200);
    expect(okName.body.pony.pony_name).toBe('晨露小马');
  });

  it('enforces cross-border consent (428), strips PII, enforces CN pre-audit, and single-zone toggle', async () => {
    const { client } = createTestClient();

    // 1. 未同意跨境公开时返回 428
    const denied = await client
      .post('/api/plaza/postcards')
      .set('x-user-id', 'u_cn_mom_01')
      .send({
        steps_count: 6500,
        image_url: 'data:image/svg+xml;utf8,<svg/>',
        caption_template_id: 'cap_commute',
        pony_skin_snapshot: {
          coat: 'coat_oat',
          mane: 'mane_chestnut',
          saddle: 'saddle_terracotta',
          accessory: 'acc_daisy',
          background: 'bg_morning_meadow',
        },
        lat: 31.2304,
        lng: 121.4737,
        weight: 54,
        phone_hash: 'secret_phone',
      });
    expect(denied.status).toBe(428);
    expect(denied.body.error).toBe('CONSENT_REQUIRED');

    // 2. 单独同意后成功发布，且网关强白名单彻底剥离经纬度/体重/手机号
    await client.post('/api/me/consent').set('x-user-id', 'u_cn_mom_01').send({});
    const ok = await client
      .post('/api/plaza/postcards')
      .set('x-user-id', 'u_cn_mom_01')
      .send({
        steps_count: 6500,
        image_url: 'data:image/svg+xml;utf8,<svg/>',
        caption_template_id: 'cap_commute',
        pony_skin_snapshot: {
          coat: 'coat_oat',
          mane: 'mane_chestnut',
          saddle: 'saddle_terracotta',
          accessory: 'acc_daisy',
          background: 'bg_morning_meadow',
        },
        lat: 31.2304,
        lng: 121.4737,
        weight: 54,
        phone_hash: 'secret_phone',
      });
    expect(ok.status).toBe(201);
    const postcardStr = JSON.stringify(ok.body.postcard);
    expect(postcardStr).not.toContain('31.2304');
    expect(postcardStr).not.toContain('secret_phone');

    // 3. 国内广场「先审后显」拦截待审海外明信片 pc_gl_ldn_pending
    const cnFeedBefore = await client
      .get('/api/plaza/feed?tab=global&viewerRegion=CN')
      .set('x-user-id', 'u_cn_mom_01');
    expect(
      cnFeedBefore.body.items.some((p: { postcard_id: string }) => p.postcard_id === 'pc_gl_ldn_pending'),
    ).toBe(false);

    const globalFeed = await client
      .get('/api/plaza/feed?tab=global&viewerRegion=GLOBAL')
      .set('x-user-id', 'u_cn_mom_01');
    expect(
      globalFeed.body.items.some((p: { postcard_id: string }) => p.postcard_id === 'pc_gl_ldn_pending'),
    ).toBe(true);

    // 机审放行后国内可见
    await client.post('/api/plaza/postcards/pc_gl_ldn_pending/approve-cn').send({});
    const cnFeedAfter = await client
      .get('/api/plaza/feed?tab=global&viewerRegion=CN')
      .set('x-user-id', 'u_cn_mom_01');
    expect(
      cnFeedAfter.body.items.some((p: { postcard_id: string }) => p.postcard_id === 'pc_gl_ldn_pending'),
    ).toBe(true);

    // 4. 一键切换单区模式：只保留 CN 明信片
    const toggle = await client
      .post('/api/compliance/single-zone-toggle')
      .send({ enabled: true });
    expect(toggle.status).toBe(200);
    expect(toggle.body.single_zone_mode).toBe(true);

    const singleZoneFeed = await client
      .get('/api/plaza/feed?tab=global&viewerRegion=CN')
      .set('x-user-id', 'u_cn_mom_01');
    expect(
      singleZoneFeed.body.items.every((p: { region_code: string }) => p.region_code === 'CN'),
    ).toBe(true);
  });

  it('rejects free-text stickers, deduplicates relations, and supports preset sticker + grass', async () => {
    const { client } = createTestClient();
    const badSticker = await client
      .post('/api/plaza/postcards/pc_gl_tyo_03/sticker')
      .send({ stickerId: '你好呀随便写点' });
    expect(badSticker.status).toBe(400);

    const goodSticker = await client
      .post('/api/plaza/postcards/pc_gl_tyo_03/sticker')
      .send({ stickerId: 's05' });
    expect(goodSticker.status).toBe(200);
    expect(goodSticker.body.postcard.sticker_counts_json.s05).toBe(1);

    const grass = await client
      .post('/api/plaza/postcards/pc_gl_tyo_03/grass')
      .set('x-user-id', 'u_cn_mom_01')
      .send({});
    expect(grass.status).toBe(200);
    expect(grass.body.lightNotice).toContain('Shanghai');

    // 重复关注同一用户应幂等返回已存在关系
    const rel1 = await client
      .post('/api/plaza/relations')
      .set('x-user-id', 'u_cn_mom_01')
      .send({ target_uid_hash: 'hash_tokyo_runner', relation_type: 'buddy' });
    expect(rel1.status).toBe(200);
    expect(rel1.body.alreadyExists).toBe(false);

    const rel2 = await client
      .post('/api/plaza/relations')
      .set('x-user-id', 'u_cn_mom_01')
      .send({ target_uid_hash: 'hash_tokyo_runner', relation_type: 'buddy' });
    expect(rel2.status).toBe(200);
    expect(rel2.body.alreadyExists).toBe(true);
    expect(rel2.body.relation.relation_id).toBe(rel1.body.relation.relation_id);
  });

  it('settles 35k weekly race, generates deterministic replay, blocks bullying nudges, and runs KOC commerce loop', async () => {
    const { client } = createTestClient();

    // 1. 周赛自动结算（36,200 步 >= 35,000，发放 2,500 积分）
    const settle = await client
      .post('/api/races/settle')
      .set('x-user-id', 'u_cn_mom_01')
      .send({});
    expect(settle.status).toBe(200);
    expect(settle.body.race.is_qualified).toBe(true);
    expect(settle.body.race.earned_points).toBe(2_500);
    expect(settle.body.replay.participants).toHaveLength(6);

    // 2. 反霸凌守卫拦截负面调侃
    const badNudge = await client
      .post('/api/races/nudge')
      .set('x-user-id', 'u_cn_mom_01')
      .send({ message: '今天体重掉秤了吗别拖后腿' });
    expect(badNudge.status).toBe(400);
    expect(badNudge.body.error).toBe('ANTI_BULLYING_VIOLATION');

    // 3. 禁止正装免费兑换 & 付邮防羊毛阀校验
    const fullsizeDenied = await client
      .post('/api/exchange/redeem')
      .set('x-user-id', 'u_cn_mom_01')
      .send({ itemId: 'akk_fullsize_box', postagePaid: true });
    expect(fullsizeDenied.status).toBe(400);
    expect(fullsizeDenied.body.error).toBe('FULLSIZE_FREE_REDEEM_FORBIDDEN');

    const unpaidPostage = await client
      .post('/api/exchange/redeem')
      .set('x-user-id', 'u_cn_mom_01')
      .send({ itemId: 'ex_sample_akk', postagePaid: false });
    expect(unpaidPostage.status).toBe(400);
    expect(unpaidPostage.body.error).toBe('POSTAGE_REQUIRED');

    // 4. 2,500 积分 + 付邮 ¥6.9 兑换试吃小样，自动跳小程序商城并触发 KOC 补贴
    const redeem = await client
      .post('/api/exchange/redeem')
      .set('x-user-id', 'u_cn_mom_01')
      .send({ itemId: 'ex_sample_akk', postagePaid: true });
    expect(redeem.status).toBe(200);
    expect(redeem.body.mallJump.kol_coupon_code).toBe('KOC-XIAOYA-35');

    // 查询积分流水应包含周赛结算与小样兑换记录
    const ledger = await client.get('/api/points/ledger').set('x-user-id', 'u_cn_mom_01');
    expect(ledger.status).toBe(200);
    expect(ledger.body.entries.length).toBeGreaterThanOrEqual(2);

    // 5. KOC 团长工作台查分佣，并模拟粉丝复购 ¥1000 正装（含35%分佣）
    const kocBefore = await client
      .get('/api/koc/dashboard')
      .set('x-user-id', 'u_cn_koc_01');
    expect(kocBefore.status).toBe(200);
    const prevSettled = kocBefore.body.attribution.settled_amount;

    const repurchase = await client
      .post('/api/koc/simulate-repurchase')
      .set('x-user-id', 'u_cn_koc_01')
      .send({ order_amount_rmb: 1000 });
    expect(repurchase.status).toBe(200);
    expect(repurchase.body.baseCommission).toBe(350);
    expect(repurchase.body.attribution.settled_amount).toBeGreaterThan(prevSettled);
  });

  it('exposes runtime mode diagnostics on /api/health', async () => {
    const { client } = createTestClient();
    const res = await client.get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.storageMode).toBe('local');
    expect(res.body.wechatMode).toBe('mock');
    expect(res.body.imageAuditMode).toBe('deterministic');
  });

  it('issues HMAC session tokens on WeChat login and enforces admin key on compliance endpoints', async () => {
    const repo = new LocalRepository({ persist: false });
    const config = {
      ...loadConfig(),
      adminApiKey: 'test_admin_secret_999',
      sessionSecret: 'test_session_secret_abc',
    };
    const { app } = createApp({ repo, config });
    const client = request(app);

    // 1. 微信登录签发 HMAC Bearer Token，可用 Authorization 头鉴权
    const login = await client.post('/api/auth/wechat').send({ code: 'koc' });
    expect(login.status).toBe(200);
    expect(login.body.token).toContain('.');

    const meWithToken = await client
      .get('/api/me')
      .set('authorization', `Bearer ${login.body.token}`);
    expect(meWithToken.status).toBe(200);
    expect(meWithToken.body.user.user_id).toBe('u_cn_koc_01');

    // 伪造 Token 返回 401
    const badToken = await client
      .get('/api/me')
      .set('authorization', 'Bearer invalid.token');
    expect(badToken.status).toBe(401);
    expect(badToken.body.error).toBe('INVALID_TOKEN');

    // 2. 配置 ADMIN_API_KEY 后，未带 x-admin-key 拦截单区总开关与人工复核放行
    const deniedToggle = await client
      .post('/api/compliance/single-zone-toggle')
      .send({ enabled: true });
    expect(deniedToggle.status).toBe(401);
    expect(deniedToggle.body.error).toBe('ADMIN_AUTH_REQUIRED');

    const okToggle = await client
      .post('/api/compliance/single-zone-toggle')
      .set('x-admin-key', 'test_admin_secret_999')
      .send({ enabled: true });
    expect(okToggle.status).toBe(200);
    expect(okToggle.body.single_zone_mode).toBe(true);
  });
});
