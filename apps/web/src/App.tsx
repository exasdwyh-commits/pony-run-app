import { useCallback, useEffect, useState } from 'react';
import { Compass, Home, Trophy, User, X } from 'lucide-react';
import type {
  ComplianceStatus,
  EquippedSkin,
  GlobalPostcard,
  HealthSource,
  KocDashboardData,
  PlazaFeedTab,
  PointsLedger,
  Pony,
  PublicUserProfile,
  RaceReplayData,
  RegionCode,
  RelationType,
  SkinOutfitSet,
  SkinSlot,
  SquadBoardResponse,
  StableOverviewResponse,
  SupportedLocale,
  WeeklyRace,
} from '@pony-run/shared';
import { api, ApiClientError, type BootstrapMeta } from './api/client';
import { PosterModal, type PosterPayload } from './components/PosterModal';
import { PlazaTab } from './tabs/PlazaTab';
import { RaceTab } from './tabs/RaceTab';
import { SpaceTab } from './tabs/SpaceTab';
import { StableTab } from './tabs/StableTab';

type NavTab = 'stable' | 'plaza' | 'race' | 'space';

export function App() {
  const [userId, setUserId] = useState('u_cn_mom_01');
  const [locale, setLocale] = useState<SupportedLocale>('zh-CN');
  const [activeTab, setActiveTab] = useState<NavTab>('stable');
  const [plazaTab, setPlazaTab] = useState<PlazaFeedTab>('global');
  const [viewerRegion, setViewerRegion] = useState<RegionCode>('CN');

  const [meta, setMeta] = useState<BootstrapMeta | null>(null);
  const [stable, setStable] = useState<StableOverviewResponse | null>(null);
  const [plazaFeed, setPlazaFeed] = useState<{
    singleZoneMode: boolean;
    followedHashes: string[];
    items: GlobalPostcard[];
  } | null>(null);
  const [raceData, setRaceData] = useState<{
    race: WeeklyRace;
    goalSteps: number;
    pointsBalance: number;
    squadBoard: SquadBoardResponse;
  } | null>(null);
  const [spaceData, setSpaceData] = useState<{
    user: PublicUserProfile;
    pony: Pony;
    badges: Array<{
      badge_id: string;
      title: string;
      gradient: [string, string];
      icon: string;
      unlocked: boolean;
    }>;
    myPostcards: GlobalPostcard[];
    pointsLedger: PointsLedger[];
    boundSquad: { kol_id: string; squad_name: string; invite_code: string } | null;
    kocDashboard: KocDashboardData | null;
  } | null>(null);
  const [compliance, setCompliance] = useState<ComplianceStatus | null>(null);
  const [posterPayload, setPosterPayload] = useState<PosterPayload | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadAllData = useCallback(
    async (targetUid: string, targetPlazaTab: PlazaFeedTab, targetRegion: RegionCode) => {
      try {
        setErrorMsg(null);
        const [boot, stableRes, feedRes, currRace, sqBoard, spaceRes, compRes] = await Promise.all([
          api.getBootstrapMeta(targetUid),
          api.getStableOverview(targetUid),
          api.getPlazaFeed(targetUid, targetPlazaTab, targetRegion),
          api.getCurrentRace(targetUid),
          api.getSquadBoard(targetUid),
          api.getSpaceProfile(targetUid),
          api.getComplianceStatus(targetUid),
        ]);

        let kocDash: KocDashboardData | null = null;
        if (spaceRes.user.is_koc) {
          kocDash = await api.getKocDashboard(targetUid);
        }

        setMeta(boot);
        setStable(stableRes);
        setPlazaFeed({
          singleZoneMode: feedRes.singleZoneMode,
          followedHashes: feedRes.followedHashes,
          items: feedRes.items,
        });
        setRaceData({
          race: currRace.race,
          goalSteps: currRace.goalSteps,
          pointsBalance: currRace.pointsBalance,
          squadBoard: sqBoard,
        });
        setSpaceData({
          ...spaceRes,
          kocDashboard: kocDash,
        });
        setCompliance(compRes);
      } catch (err) {
        const message = err instanceof Error ? err.message : '加载数据失败，请检查后端服务是否启动';
        setErrorMsg(message);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    loadAllData(userId, plazaTab, viewerRegion);
  }, [userId, plazaTab, viewerRegion, loadAllData]);

  const withFeedback = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (err) {
      if (err instanceof ApiClientError || err instanceof Error) {
        showToast(err.message);
      } else {
        showToast('操作失败');
      }
    }
  };

  if (loading) {
    return (
      <div className="phone-viewport">
        <main className="phone-shell" style={{ justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <div style={{ fontWeight: 700, fontSize: 16 }}>小马正在热身中...</div>
          <div className="muted-text" style={{ marginTop: 6 }}>正在连接晨光牧场与双区网关</div>
        </main>
      </div>
    );
  }

  if (errorMsg || !meta || !stable || !plazaFeed || !raceData || !spaceData) {
    return (
      <div className="phone-viewport">
        <main className="phone-shell" style={{ justifyContent: 'center', alignItems: 'center', padding: 24, textAlign: 'center' }}>
          <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 8 }}>无法连接后端服务</div>
          <div className="muted-text" style={{ marginBottom: 14 }}>{errorMsg ?? '数据未就绪'}</div>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setLoading(true);
              loadAllData(userId, plazaTab, viewerRegion);
            }}
          >
            重新连接
          </button>
        </main>
      </div>
    );
  }

  return (
    <div className="phone-viewport">
      <div className="phone-shell">
        {toast && (
          <div className="toast-banner" role="status">
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              style={{ border: 'none', background: 'transparent', color: 'inherit', cursor: 'pointer', padding: 2 }}
              aria-label="关闭提示"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* 顶栏：品牌锁标 + 演示角色/多语言母语切换 */}
        <header className="app-topbar">
          <div className="brand-lockup">
            <div className="brand-mark" aria-hidden="true">马</div>
            <span className="brand-title">小马快跑</span>
          </div>

          <div className="topbar-controls">
            <select
              aria-label="切换演示角色"
              className="compact-select"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
            >
              {meta.demoAccounts.map((acc) => (
                <option key={acc.user_id} value={acc.user_id}>
                  {acc.label}
                </option>
              ))}
            </select>
            <select
              aria-label="切换母语视角"
              className="compact-select"
              value={locale}
              onChange={(e) => setLocale(e.target.value as SupportedLocale)}
            >
              <option value="zh-CN">中文</option>
              <option value="en">EN</option>
              <option value="ja">日本語</option>
              <option value="ko">한국어</option>
            </select>
          </div>
        </header>

        {/* 主内容区：严格 4 Tab */}
        <main className="app-scroll">
          {activeTab === 'stable' && (
            <StableTab
              overview={stable}
              onSyncSteps={async (rawSteps: number, source: HealthSource) => {
                await withFeedback(async () => {
                  const res = await api.syncSteps(userId, rawSteps, source);
                  showToast(
                    res.deltaEffective > 0
                      ? `已同步步数，周耐力 +${res.deltaEffective} 步${res.deltaExcessCoins > 0 ? `（超额折算 +${res.deltaExcessCoins} 风尚币）` : ''}`
                      : res.deltaExcessCoins > 0
                        ? `超额步数折算 +${res.deltaExcessCoins} 风尚币`
                        : '步数已是最新状态',
                  );
                  await loadAllData(userId, plazaTab, viewerRegion);
                });
              }}
              onClaimBox={async (boxKey) => {
                await withFeedback(async () => {
                  const res = await api.claimBox(userId, boxKey);
                  showToast(`收菜成功！获得 +${res.claimed.hay} 草料与 +${res.claimed.coins} 风尚币`);
                  await loadAllData(userId, plazaTab, viewerRegion);
                });
              }}
              onActivateRestDay={async () => {
                await withFeedback(async () => {
                  const res = await api.activateRestDay(userId);
                  showToast(res.message);
                  await loadAllData(userId, plazaTab, viewerRegion);
                });
              }}
              onEquipOrUnlockSkin={async (skinSet: SkinOutfitSet, isUnlocked: boolean) => {
                await withFeedback(async () => {
                  if (isUnlocked) {
                    await api.equipSkin(userId, skinSet.slots);
                    showToast(`已换上「${skinSet.name}」（纯外观无属性加成）`);
                  } else {
                    await api.unlockSkinSet(userId, skinSet.set_id);
                    showToast(`已解锁并穿戴「${skinSet.name}」`);
                  }
                  await loadAllData(userId, plazaTab, viewerRegion);
                });
              }}
              onEquipSlot={async (slot: SkinSlot, value: string) => {
                await withFeedback(async () => {
                  await api.equipSkin(userId, { [slot]: value });
                  showToast('已混搭更换小马部位外观');
                  await loadAllData(userId, plazaTab, viewerRegion);
                });
              }}
              onClaimRewardAd={async () => {
                await withFeedback(async () => {
                  const res = await api.claimRewardAd(userId);
                  showToast(res.message);
                  await loadAllData(userId, plazaTab, viewerRegion);
                });
              }}
              onRenamePony={async (ponyName: string) => {
                await withFeedback(async () => {
                  await api.renamePony(userId, ponyName);
                  showToast(`小马已更名为「${ponyName}」`);
                  await loadAllData(userId, plazaTab, viewerRegion);
                });
              }}
            />
          )}

          {activeTab === 'plaza' && (
            <PlazaTab
              user={stable.user}
              ponySkin={stable.pony.equipped_skin_json}
              todaySteps={stable.today.raw_steps}
              locale={locale}
              feedTab={plazaTab}
              viewerRegion={viewerRegion}
              singleZoneMode={plazaFeed.singleZoneMode}
              items={plazaFeed.items}
              followedHashes={plazaFeed.followedHashes}
              scenePresets={meta.scenePresets}
              onChangeTab={setPlazaTab}
              onChangeViewerRegion={setViewerRegion}
              onSendSticker={async (postcardId, stickerId) => {
                await withFeedback(async () => {
                  await api.sendSticker(userId, postcardId, stickerId);
                  showToast('已送出多语言贴纸夸夸 ✨');
                  await loadAllData(userId, plazaTab, viewerRegion);
                });
              }}
              onSendGrass={async (postcardId) => {
                await withFeedback(async () => {
                  const res = await api.sendGrass(userId, postcardId);
                  showToast(res.lightNotice);
                  await loadAllData(userId, plazaTab, viewerRegion);
                });
              }}
              onAddRelation={async (targetUidHash: string, relationType: RelationType) => {
                await withFeedback(async () => {
                  await api.addRelation(userId, targetUidHash, relationType);
                  showToast('已结成无私信互督搭子 🤝');
                  await loadAllData(userId, plazaTab, viewerRegion);
                });
              }}
              onGrantConsent={async () => {
                await api.grantCrossBorderConsent(userId);
                showToast('已记录全球展示单独同意');
              }}
              onCreatePostcard={async (payload) => {
                await withFeedback(async () => {
                  const res = await api.createPostcard(userId, {
                    ...payload,
                    is_kol_post: stable.user.is_koc,
                    squad_id: spaceData.boundSquad?.kol_id ?? null,
                  });
                  showToast(res.auditNotice);
                  await loadAllData(userId, plazaTab, viewerRegion);
                });
              }}
              onSharePoster={(pc) =>
                setPosterPayload({
                  title: `${pc.author_nickname} 的认真生活明信片`,
                  subtitle: '走路养马 · 记录每日松弛健康时刻',
                  cityLabel: `${pc.flag_code} ${pc.city_name}`,
                  stepsText: `${pc.steps_count.toLocaleString('en-US')} 步`,
                  imageUrl: pc.image_url,
                  highlightLine: `收到 ${pc.grass_count} 把草料`,
                })
              }
            />
          )}

          {activeTab === 'race' && (
            <RaceTab
              race={raceData.race}
              goalSteps={raceData.goalSteps}
              pointsBalance={raceData.pointsBalance}
              unlockedBadgeIds={stable.pony.showcase_badge_ids}
              squadBoard={raceData.squadBoard}
              exchangeCatalog={meta.exchangeCatalog}
              onSettleRace={async () => {
                try {
                  const res = await api.settleRace(userId);
                  showToast(
                    res.alreadySettled
                      ? '本周周赛已结算，为你打开 24 秒动画回放'
                      : `周赛结算成功！积分余额 ${res.pointsBalance.toLocaleString('en-US')}`,
                  );
                  await loadAllData(userId, plazaTab, viewerRegion);
                  return res.replay;
                } catch (err) {
                  showToast(err instanceof Error ? err.message : '结算失败');
                  throw err;
                }
              }}
              onOpenReplay={async () => {
                try {
                  return await api.getRaceReplay(userId, raceData.race.week_id);
                } catch (err) {
                  showToast(err instanceof Error ? err.message : '加载回放失败');
                  throw err;
                }
              }}
              onToggleThursdayNudge={async (enabled) => {
                await withFeedback(async () => {
                  await api.updatePreferences(userId, enabled);
                  showToast(enabled ? '已开启周四晚间温柔缺口提醒' : '已关闭周四缺口提醒');
                  await loadAllData(userId, plazaTab, viewerRegion);
                });
              }}
              onSendGentleNudge={async (msg) => {
                await withFeedback(async () => {
                  const res = await api.sendGentleNudge(userId, msg);
                  showToast(`已向搭子发送温柔鼓励：「${res.message}」`);
                });
              }}
              onClaimBadge={async (badgeId) => {
                await withFeedback(async () => {
                  await api.claimBadge(userId, badgeId);
                  showToast('点亮主题徽章成功，积分已入账！');
                  await loadAllData(userId, plazaTab, viewerRegion);
                });
              }}
              onRedeemItem={async (itemId, postagePaid) => {
                try {
                  const res = await api.redeemExchange(userId, itemId, postagePaid);
                  showToast(`核销成功！凭证码 ${res.redeemCode}`);
                  await loadAllData(userId, plazaTab, viewerRegion);
                  return { redeemCode: res.redeemCode, mallJump: res.mallJump };
                } catch (err) {
                  showToast(err instanceof Error ? err.message : '兑换失败');
                  throw err;
                }
              }}
              onGenerateRacePoster={(rep: RaceReplayData, snapshotDataUrl?: string) =>
                setPosterPayload({
                  title: `${stable.user.nickname} · ${rep.week_id} 周赛完赛`,
                  subtitle: `个人排名第 ${rep.self_rank} 名 · 认真生活奖牌档案`,
                  cityLabel: `${stable.user.flag_code} ${stable.user.city_name}`,
                  stepsText: `${rep.team_contribution_steps.toLocaleString('en-US')} 步`,
                  imageUrl: snapshotDataUrl,
                  highlightLine: `本周入账 +${rep.earned_points} 积分`,
                })
              }
            />
          )}

          {activeTab === 'space' && (
            <SpaceTab
              user={spaceData.user}
              pony={spaceData.pony}
              badges={spaceData.badges}
              myPostcards={spaceData.myPostcards}
              pointsLedger={spaceData.pointsLedger}
              boundSquad={spaceData.boundSquad}
              kocDashboard={spaceData.kocDashboard}
              complianceStatus={compliance}
              onJoinSquad={async (code) => {
                await withFeedback(async () => {
                  const res = await api.joinKocSquad(userId, code);
                  showToast(`已成功加入「${res.joinedSquad.squad_name}」`);
                  await loadAllData(userId, plazaTab, viewerRegion);
                });
              }}
              onCreateSquad={async (name) => {
                await withFeedback(async () => {
                  await api.createKocSquad(userId, name);
                  showToast('已更新 21 天燃脂马场设置');
                  await loadAllData(userId, plazaTab, viewerRegion);
                });
              }}
              onSimulateRepurchase={async (amount) => {
                await withFeedback(async () => {
                  const res = await api.simulateRepurchase(userId, amount);
                  showToast(
                    `粉丝正装复购 ¥${res.orderAmountRmb}，分佣 +¥${res.baseCommission}${res.tierDelta > 0 ? ` + 阶梯返点 ¥${res.tierDelta}` : ''} 已记入账本`,
                  );
                  await loadAllData(userId, plazaTab, viewerRegion);
                });
              }}
              onToggleSingleZone={async (enabled) => {
                await withFeedback(async () => {
                  await api.toggleSingleZoneMode(userId, enabled);
                  showToast(
                    enabled
                      ? '已切换为【单区纯国内模式】，境外数据已即时屏蔽'
                      : '已恢复【双区最小化同步网关】',
                  );
                  await loadAllData(userId, plazaTab, viewerRegion);
                });
              }}
              onSharePostcardPoster={(pc) =>
                setPosterPayload({
                  title: `${pc.author_nickname} 的生活沉淀`,
                  subtitle: 'QQ空间式健康档案 · 时间轴明信片',
                  cityLabel: `${pc.flag_code} ${pc.city_name}`,
                  stepsText: `${pc.steps_count.toLocaleString('en-US')} 步`,
                  imageUrl: pc.image_url,
                  highlightLine: pc.created_at.slice(0, 10),
                })
              }
              onCopyText={(label, text) => showToast(`已复制${label}：${text}`)}
            />
          )}
        </main>

        {/* 严格 4 Tab 底部导航，无私信聊天室入口 */}
        <nav className="bottom-nav" aria-label="主导航栏">
          <button
            type="button"
            className={`nav-item ${activeTab === 'stable' ? 'active' : ''}`}
            onClick={() => setActiveTab('stable')}
          >
            <Home size={20} strokeWidth={1.9} />
            <span>我的马厩</span>
          </button>
          <button
            type="button"
            className={`nav-item ${activeTab === 'plaza' ? 'active' : ''}`}
            onClick={() => setActiveTab('plaza')}
          >
            <Compass size={20} strokeWidth={1.9} />
            <span>世界广场</span>
          </button>
          <button
            type="button"
            className={`nav-item ${activeTab === 'race' ? 'active' : ''}`}
            onClick={() => setActiveTab('race')}
          >
            <Trophy size={20} strokeWidth={1.9} />
            <span>周赛与奖牌</span>
          </button>
          <button
            type="button"
            className={`nav-item ${activeTab === 'space' ? 'active' : ''}`}
            onClick={() => setActiveTab('space')}
          >
            <User size={20} strokeWidth={1.9} />
            <span>我的空间</span>
          </button>
        </nav>

        <PosterModal
          payload={posterPayload}
          onClose={() => setPosterPayload(null)}
          onShareTip={(channel) => showToast(`已调起「${channel}」海报分享面板`)}
        />
      </div>
    </div>
  );
}
export default App;
