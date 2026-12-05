import { useState } from 'react';
import {
  Award,
  BellOff,
  BellRing,
  Flag,
  HeartHandshake,
  Play,
  ShoppingBag,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  THEME_BADGES,
  type ExchangeItem,
  type RaceReplayData,
  type SquadBoardResponse,
  type WeeklyRace,
} from '@pony-run/shared';
import { RaceReplay3D } from '../components/RaceReplay3D';

interface RaceTabProps {
  race: WeeklyRace;
  goalSteps: number;
  pointsBalance: number;
  unlockedBadgeIds: string[];
  squadBoard: SquadBoardResponse;
  exchangeCatalog: ExchangeItem[];
  onSettleRace: () => Promise<RaceReplayData>;
  onOpenReplay: () => Promise<RaceReplayData>;
  onToggleThursdayNudge: (enabled: boolean) => Promise<void>;
  onSendGentleNudge: (message: string) => Promise<void>;
  onClaimBadge: (badgeId: string) => Promise<void>;
  onRedeemItem: (
    itemId: string,
    postagePaid: boolean,
  ) => Promise<{
    redeemCode: string;
    mallJump: {
      app_id: string;
      path: string;
      redeem_code: string;
      kol_coupon_code: string | null;
      postage_rmb: number;
      mall_notice: string;
    } | null;
  }>;
  onGenerateRacePoster: (replay: RaceReplayData, snapshotDataUrl?: string) => void;
}

export function RaceTab({
  race,
  goalSteps,
  pointsBalance,
  unlockedBadgeIds,
  squadBoard,
  exchangeCatalog,
  onSettleRace,
  onOpenReplay,
  onToggleThursdayNudge,
  onSendGentleNudge,
  onClaimBadge,
  onRedeemItem,
  onGenerateRacePoster,
}: RaceTabProps) {
  const [activeReplay, setActiveReplay] = useState<RaceReplayData | null>(null);
  const [mallModal, setMallModal] = useState<{
    item: ExchangeItem;
    jump: {
      app_id: string;
      path: string;
      redeem_code: string;
      kol_coupon_code: string | null;
      postage_rmb: number;
      mall_notice: string;
    } | null;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const ratio = Math.min(100, Math.round((race.weekly_total_steps / goalSteps) * 100));
  const gap = Math.max(0, goalSteps - race.weekly_total_steps);

  return (
    <>
      {/* 周日自动结算赛卡片 */}
      <section className="paper-surface" aria-label="周赛自动结算进度">
        <div className="section-head">
          <div>
            <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Trophy size={18} color="#E06D44" />
              {race.week_id} 周赛 · 35,000 步完赛线
            </h2>
            <div className="muted-text" style={{ fontSize: 12 }}>
              日均 5,000 步即完赛 · 周日自动结算，随时看动画回放
            </div>
          </div>
          <span className="pill-badge honey">
            <Sparkles size={12} />{' '}
            <span className="tabular-nums">{pointsBalance.toLocaleString('en-US')}</span> 积分
          </span>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
          <span className="tabular-nums">
            本周累计 {race.weekly_total_steps.toLocaleString('en-US')} 步
          </span>
          <span style={{ color: gap === 0 ? 'var(--brand-sage-deep)' : 'var(--brand-terracotta)' }}>
            {gap === 0 ? '已达完赛标准 ✓' : `距 35,000 步差 ${gap.toLocaleString('en-US')} 步`}
          </span>
        </div>
        <div className="progress-track" style={{ marginBottom: 12 }}>
          <div className="progress-fill terracotta" style={{ width: `${ratio}%` }} />
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="btn-primary"
            style={{ flex: 1 }}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const replay = await onSettleRace();
                setActiveReplay(replay);
              } catch {
                // error toast already surfaced
              } finally {
                setBusy(false);
              }
            }}
          >
            <Flag size={15} />
            {race.settled_at ? '已结算 (+2,500分)' : '模拟周日自动结算 (+2,500分)'}
          </button>
          <button
            type="button"
            className="btn-secondary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const replay = await onOpenReplay();
                setActiveReplay(replay);
              } catch {
                // error toast already surfaced
              } finally {
                setBusy(false);
              }
            }}
          >
            <Play size={14} />
            24秒赛跑回放
          </button>
        </div>
      </section>

      {/* 互督与反霸凌搭子看板 */}
      <section className="paper-surface" aria-label="互督反霸凌跑团看板">
        <div className="section-head">
          <div>
            <h3 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <HeartHandshake size={17} color="#4C8B5C" />
              {squadBoard.squad_name} · 互督缺口看板
            </h3>
            <div className="muted-text" style={{ fontSize: 12 }}>
              反焦虑规范：仅展示本周步数与距 35,000 步缺口，严禁体重或羞辱表达
            </div>
          </div>
          <button
            type="button"
            className={squadBoard.thursday_nudge_enabled ? 'btn-sage' : 'btn-secondary'}
            style={{ fontSize: 11.5, padding: '5px 10px' }}
            onClick={() => onToggleThursdayNudge(!squadBoard.thursday_nudge_enabled)}
          >
            {squadBoard.thursday_nudge_enabled ? <BellRing size={13} /> : <BellOff size={13} />}
            {squadBoard.thursday_nudge_enabled ? '周四温柔提醒: 开' : '周四提醒: 默认关'}
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
          {squadBoard.members.map((m) => (
            <div
              key={m.uid_hash}
              className="tinted-surface"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 10px',
              }}
            >
              <span style={{ fontWeight: 600, fontSize: 13 }}>
                {m.flag_code} {m.nickname}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                <span className="tabular-nums" style={{ fontWeight: 700 }}>
                  {m.weekly_steps.toLocaleString('en-US')} 步
                </span>
                <span className={`pill-badge ${m.is_qualified ? 'sage' : 'terracotta'}`}>
                  {m.is_qualified ? '已完赛' : `缺口 ${m.gap_to_goal.toLocaleString('en-US')}`}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>一键发送温柔轻侃互助（已过反霸凌词库校验）：</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {squadBoard.gentle_reminder_templates.slice(0, 2).map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              className="btn-secondary"
              style={{ fontSize: 11.5, textAlign: 'left', borderRadius: 12, padding: '6px 10px' }}
              onClick={() => onSendGentleNudge(tpl.id)}
            >
              “{tpl.text}”
            </button>
          ))}
        </div>
      </section>

      {/* Keep 式主题挑战与实体奖牌预览 */}
      <section className="paper-surface" aria-label="Keep式主题徽章与实体奖牌">
        <div className="section-head">
          <h3 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Award size={17} color="#C9933B" />
            Keep 式主题徽章与金属奖牌
          </h3>
          <span className="muted-text" style={{ fontSize: 12 }}>客单 ¥39–69 实体章</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
          {THEME_BADGES.map((badge) => {
            const unlocked = unlockedBadgeIds.includes(badge.badge_id);
            return (
              <div
                key={badge.badge_id}
                className="tinted-surface"
                style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}
              >
                <div>
                  <img
                    src={`/assets/badges/${badge.badge_id}.png`}
                    alt={badge.title}
                    width={58}
                    height={58}
                    style={{
                      display: 'block',
                      marginBottom: 6,
                      objectFit: 'contain',
                      opacity: unlocked ? 1 : 0.52,
                      filter: unlocked ? 'drop-shadow(0 4px 10px rgba(201,147,59,0.28))' : 'grayscale(0.35)',
                    }}
                  />
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{badge.title}</div>
                  <div className="muted-text" style={{ fontSize: 11 }}>{badge.subtitle}</div>
                  <div style={{ fontSize: 11, color: '#8F631D', fontWeight: 600, marginTop: 4 }}>
                    实体章：{badge.physical_medal_name} (¥{badge.physical_medal_price_rmb})
                  </div>
                </div>

                <button
                  type="button"
                  disabled={unlocked || busy}
                  className={unlocked ? 'btn-sage' : 'btn-secondary'}
                  style={{ width: '100%', fontSize: 12, padding: '6px 8px' }}
                  onClick={() => onClaimBadge(badge.badge_id)}
                >
                  {unlocked ? '已点亮收藏' : `点亮 (+${badge.reward_points}分)`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 三层积分兑换商城（严禁免费兑正装） */}
      <section className="paper-surface" aria-label="三层积分兑换商城">
        <div className="section-head">
          <h3 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <ShoppingBag size={17} color="#E06D44" />
            三层积分核销商城
          </h3>
          <span className="pill-badge terracotta">正装仅限独立商城复购</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {exchangeCatalog.map((item) => {
            const affordable = pointsBalance >= item.cost_points;
            return (
              <div
                key={item.id}
                className="tinted-surface"
                style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                  <div>
                    <span className="pill-badge" style={{ marginBottom: 4, fontSize: 11 }}>
                      {item.badge_tag}
                    </span>
                    <div style={{ fontWeight: 700, fontSize: 13.5 }}>{item.title}</div>
                    <div className="muted-text" style={{ fontSize: 12 }}>{item.subtitle}</div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div className="tabular-nums" style={{ fontWeight: 700, color: 'var(--brand-terracotta)' }}>
                      {item.cost_points.toLocaleString('en-US')} 积分
                    </div>
                    {item.postage_rmb ? (
                      <div style={{ fontSize: 11.5, color: 'var(--brand-sage-deep)', fontWeight: 600 }}>
                        + 自付 ¥{item.postage_rmb} 邮费
                      </div>
                    ) : null}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!affordable || busy}
                  className={affordable ? 'btn-primary' : 'btn-secondary'}
                  style={{ alignSelf: 'flex-end', padding: '6px 14px', fontSize: 12.5 }}
                  onClick={async () => {
                    if ((item.postage_rmb ?? 0) > 0) {
                      setMallModal({ item, jump: null });
                      return;
                    }
                    setBusy(true);
                    try {
                      const res = await onRedeemItem(item.id, false);
                      if (res.mallJump) {
                        setMallModal({ item, jump: res.mallJump });
                      }
                    } catch {
                      // error toast already surfaced
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {affordable
                    ? item.postage_rmb
                      ? `付邮 ¥${item.postage_rmb} 领小样`
                      : '立即兑换'
                    : `还差 ${(item.cost_points - pointsBalance).toLocaleString('en-US')} 分`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <RaceReplay3D
        replay={activeReplay}
        onClose={() => setActiveReplay(null)}
        onGeneratePoster={(rep, snap) => {
          setActiveReplay(null);
          onGenerateRacePoster(rep, snap);
        }}
      />

      {/* 防羊毛付邮领小样 & 跳独立微信小程序商城弹窗 */}
      {mallModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="微信小程序商城核销">
          <div className="modal-sheet">
            <h3 className="section-title" style={{ marginBottom: 8 }}>
              {mallModal.jump ? '微信小程序商城核销单已生成' : '确认付邮兑换试吃小样'}
            </h3>
            {mallModal.jump ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="tinted-surface" style={{ fontSize: 13 }}>
                  <div><strong>凭证码：</strong><span className="tabular-nums">{mallModal.jump.redeem_code}</span></div>
                  <div><strong>跳转小程序 AppID：</strong>{mallModal.jump.app_id}</div>
                  <div><strong>路径：</strong><code style={{ fontSize: 11 }}>{mallModal.jump.path}</code></div>
                  {mallModal.jump.kol_coupon_code && (
                    <div style={{ color: 'var(--brand-sage-deep)', fontWeight: 700, marginTop: 4 }}>
                      已自动绑定团长复购包裹卡券码：{mallModal.jump.kol_coupon_code}
                    </div>
                  )}
                </div>
                <p className="muted-text" style={{ margin: 0 }}>{mallModal.jump.mall_notice}</p>
                <button type="button" className="btn-primary" onClick={() => setMallModal(null)}>
                  完成模拟跳转
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <p style={{ margin: 0, fontSize: 13.5 }}>
                  兑换 <strong>{mallModal.item.title}</strong> 将扣除{' '}
                  <strong className="tabular-nums">{mallModal.item.cost_points}</strong> 积分并自付{' '}
                  <strong>¥{mallModal.item.postage_rmb}</strong> 邮费（防羊毛阀），成功后生成凭证跳转独立微信小程序商城。
                </p>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ flex: 1 }}
                    onClick={() => setMallModal(null)}
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ flex: 1 }}
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const res = await onRedeemItem(mallModal.item.id, true);
                        setMallModal({ item: mallModal.item, jump: res.mallJump });
                      } catch {
                        // error toast already surfaced
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    确认付邮 ¥{mallModal.item.postage_rmb} 兑换
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
