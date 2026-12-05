import { useState } from 'react';
import {
  Award,
  BarChart3,
  CheckCircle2,
  Coins,
  Copy,
  Image as ImageIcon,
  Share2,
  Users,
} from 'lucide-react';
import type {
  ComplianceStatus,
  GlobalPostcard,
  KocDashboardData,
  PointsLedger,
  Pony,
  PublicUserProfile,
} from '@pony-run/shared';
import { ComplianceInspector } from '../components/ComplianceInspector';
import { PonyCanvas } from '../components/PonyCanvas';

interface SpaceTabProps {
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
  complianceStatus: ComplianceStatus | null;
  onJoinSquad: (inviteCode: string) => Promise<void>;
  onCreateSquad: (squadName: string) => Promise<void>;
  onSimulateRepurchase: (orderAmountRmb: number) => Promise<void>;
  onToggleSingleZone: (enabled: boolean) => Promise<void>;
  onSharePostcardPoster: (postcard: GlobalPostcard) => void;
  onCopyText: (label: string, text: string) => void;
}

export function SpaceTab({
  user,
  pony,
  badges,
  myPostcards,
  pointsLedger,
  boundSquad,
  kocDashboard,
  complianceStatus,
  onJoinSquad,
  onCreateSquad,
  onSimulateRepurchase,
  onToggleSingleZone,
  onSharePostcardPoster,
  onCopyText,
}: SpaceTabProps) {
  const [inviteInput, setInviteInput] = useState('XY21RUN');
  const [newSquadName, setNewSquadName] = useState(
    kocDashboard?.attribution.squad_name ?? '小雅的 21 天元气燃脂马场',
  );
  const [busy, setBusy] = useState(false);
  const [ledgerFilter, setLedgerFilter] = useState<'all' | 'race' | 'exchange' | 'badge'>('all');
  const [ledgerExpanded, setLedgerExpanded] = useState(false);

  return (
    <>
      {/* 上半屏：QQ空间式身份与荣誉资产墙 */}
      <section className="paper-surface" aria-label="个人身份与荣誉资产">
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <div style={{ width: 108, flexShrink: 0 }}>
            <PonyCanvas skin={pony.equipped_skin_json} size={108} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <h2 className="section-title" style={{ fontSize: 18 }}>{user.nickname}</h2>
              {user.is_koc && <span className="pill-badge honey">认证 KOC 团长</span>}
            </div>
            <div className="muted-text" style={{ fontSize: 12.5, marginTop: 2 }}>
              {user.flag_code} {user.city_name} · 连续打卡{' '}
              <strong className="tabular-nums">{user.streak_days}</strong> 天
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
              <span className="pill-badge terracotta">
                积分 <strong className="tabular-nums">{user.points_balance.toLocaleString('en-US')}</strong>
              </span>
              <span className="pill-badge sage">
                风尚币 <strong className="tabular-nums">{pony.fashion_coins}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* Keep 式动态徽章墙 */}
        <div style={{ marginTop: 14 }}>
          <div className="section-head" style={{ marginBottom: 8 }}>
            <span style={{ fontWeight: 700, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 5 }}>
              <Award size={15} color="#C9933B" />
              荣誉徽章墙（已点亮 {badges.filter((b) => b.unlocked).length} / {badges.length}）
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
            {badges.map((b) => (
              <div
                key={b.badge_id}
                className="tinted-surface"
                style={{
                  padding: '8px 4px',
                  textAlign: 'center',
                  opacity: b.unlocked ? 1 : 0.45,
                }}
              >
                <img
                  src={`/assets/badges/${b.badge_id}.png`}
                  alt={b.title}
                  width={46}
                  height={46}
                  style={{
                    display: 'block',
                    margin: '0 auto 4px',
                    objectFit: 'contain',
                    filter: b.unlocked ? 'drop-shadow(0 3px 8px rgba(201,147,59,0.28))' : 'grayscale(0.5)',
                  }}
                />
                <div style={{ fontSize: 11, fontWeight: 600, lineHeight: 1.25 }}>{b.title}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* KOC 博主/团长工作台 或 普通用户团码绑定 */}
      {user.is_koc && kocDashboard ? (
        <section className="paper-surface" aria-label="KOC博主团长工作台">
          <div className="section-head">
            <h3 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <BarChart3 size={17} color="#E06D44" />
              KOC 博主三层分佣工作台
            </h3>
            <span className="pill-badge sage">正装分佣 {Math.round(kocDashboard.attribution.commission_rate * 100)}%</span>
          </div>

          <div className="tinted-surface" style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{kocDashboard.attribution.squad_name}</div>
                <div className="muted-text" style={{ fontSize: 12 }}>
                  专属团码：<strong>{kocDashboard.attribution.invite_code}</strong> · 商城包裹券：
                  <strong>{kocDashboard.attribution.mall_coupon_code}</strong>
                </div>
              </div>
              <button
                type="button"
                className="btn-secondary"
                style={{ fontSize: 11.5, padding: '5px 10px' }}
                onClick={() =>
                  onCopyText('团码与专属券码', `${kocDashboard.attribution.invite_code} / ${kocDashboard.attribution.mall_coupon_code}`)
                }
              >
                <Copy size={12} /> 复制
              </button>
            </div>

            <div style={{ display: 'flex', gap: 6 }}>
              <input
                type="text"
                value={newSquadName}
                onChange={(e) => setNewSquadName(e.target.value)}
                aria-label="修改21天马场名称"
                style={{
                  flex: 1,
                  padding: '6px 10px',
                  borderRadius: 999,
                  border: '1px solid var(--border-strong)',
                  background: 'var(--surface-paper)',
                  fontSize: 12.5,
                }}
              />
              <button
                type="button"
                className="btn-secondary"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onCreateSquad(newSquadName);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                更新马场名称
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 10 }}>
            <div className="tinted-surface" style={{ padding: 10 }}>
              <div className="muted-text" style={{ fontSize: 11 }}>团员周完赛率</div>
              <div className="tabular-nums" style={{ fontSize: 17, fontWeight: 700 }}>
                {kocDashboard.weekly_completion_rate}%
              </div>
              <div className="muted-text" style={{ fontSize: 11 }}>
                {kocDashboard.attribution.qualified_member_count}/{kocDashboard.attribution.member_count} 人
              </div>
            </div>
            <div className="tinted-surface" style={{ padding: 10 }}>
              <div className="muted-text" style={{ fontSize: 11 }}>试吃小样申领</div>
              <div className="tabular-nums" style={{ fontSize: 17, fontWeight: 700 }}>
                {kocDashboard.attribution.sample_claimed_count} 人
              </div>
              <div style={{ fontSize: 11, color: 'var(--brand-sage-deep)', fontWeight: 600 }}>
                补贴 ¥{kocDashboard.subsidy_earned_rmb}
              </div>
            </div>
            <div className="tinted-surface" style={{ padding: 10 }}>
              <div className="muted-text" style={{ fontSize: 11 }}>累计待结分佣</div>
              <div className="tabular-nums" style={{ fontSize: 17, fontWeight: 700, color: 'var(--brand-terracotta)' }}>
                ¥{kocDashboard.attribution.settled_amount.toFixed(1)}
              </div>
              <div className="muted-text" style={{ fontSize: 11 }}>
                正装 {kocDashboard.attribution.fullsize_orders_count} 单
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn-primary"
            style={{ width: '100%' }}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onSimulateRepurchase(399);
              } finally {
                setBusy(false);
              }
            }}
          >
            <Coins size={15} />
            模拟粉丝用包裹券码复购正装 ¥399（+35% 分佣 ¥139.65）
          </button>

          {kocDashboard.recent_events.length > 0 && (
            <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 5 }}>
              {kocDashboard.recent_events.slice(0, 4).map((ev) => (
                <div
                  key={ev.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 12,
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <span>
                    {ev.member_nickname} ·{' '}
                    {ev.type === 'sample_claim' ? '付邮领试吃小样' : `正装复购 ¥${ev.amount_rmb}`}
                  </span>
                  <strong className="tabular-nums" style={{ color: 'var(--brand-sage-deep)' }}>
                    +¥{ev.commission_rmb}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="paper-surface" aria-label="绑定博主跑团">
          <div className="section-head">
            <h3 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Users size={17} color="#E06D44" />
              我的博主跑团归因
            </h3>
            {boundSquad && (
              <span className="pill-badge sage">
                <CheckCircle2 size={12} /> 已入团
              </span>
            )}
          </div>
          {boundSquad ? (
            <div className="tinted-surface" style={{ fontSize: 13 }}>
              当前所在马场：<strong>{boundSquad.squad_name}</strong>（团码{' '}
              <strong>{boundSquad.invite_code}</strong>）—— 兑小样自动带出团长专属正装复购券。
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                type="text"
                value={inviteInput}
                onChange={(e) => setInviteInput(e.target.value)}
                placeholder="输入团码如 XY21RUN"
                style={{
                  flex: 1,
                  padding: '8px 12px',
                  borderRadius: 999,
                  border: '1px solid var(--border-strong)',
                  background: 'var(--surface-paper)',
                  fontSize: 13,
                }}
              />
              <button
                type="button"
                className="btn-primary"
                onClick={() => onJoinSquad(inviteInput)}
              >
                绑定跑团
              </button>
            </div>
          )}
        </section>
      )}

      {/* 下半屏：QQ 空间式健康生活明信片九宫格时间轴 */}
      <section className="paper-surface" aria-label="历史沉淀明信片相册">
        <div className="section-head">
          <h3 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <ImageIcon size={17} color="#4C8B5C" />
            健康生活明信片档案（{myPostcards.length} 张）
          </h3>
          <span className="muted-text" style={{ fontSize: 12 }}>点击生成海报分享</span>
        </div>

        {myPostcards.length === 0 ? (
          <div className="tinted-surface" style={{ textAlign: 'center', fontSize: 13, color: 'var(--ink-secondary)' }}>
            去「世界广场」发布第 1 张拍立得明信片，开启你的生活时间轴
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {myPostcards.map((pc) => (
              <button
                key={pc.postcard_id}
                type="button"
                onClick={() => onSharePostcardPoster(pc)}
                style={{
                  padding: 4,
                  background: '#FFFFFF',
                  border: '1px solid var(--border-warm)',
                  borderRadius: 10,
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <div style={{ aspectRatio: '1', borderRadius: 6, overflow: 'hidden', position: 'relative' }}>
                  <img
                    src={pc.image_url}
                    alt={pc.city_name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                  <span
                    style={{
                      position: 'absolute',
                      right: 4,
                      bottom: 4,
                      background: 'rgba(45,38,32,0.7)',
                      color: '#FFF',
                      borderRadius: 999,
                      padding: '1px 5px',
                      fontSize: 10,
                    }}
                  >
                    <Share2 size={9} />
                  </span>
                </div>
                <div className="tabular-nums" style={{ fontSize: 11, fontWeight: 700, marginTop: 4 }}>
                  {pc.steps_count.toLocaleString('en-US')} 步
                </div>
                <div className="muted-text" style={{ fontSize: 10 }}>
                  {pc.created_at.slice(5, 10)} · {pc.city_name}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 积分流水明细 */}
      {pointsLedger.length > 0 && (() => {
        const filteredLedger = pointsLedger.filter((l) => {
          if (ledgerFilter === 'all') return true;
          if (ledgerFilter === 'race') return l.source_type === 'weekly_race';
          if (ledgerFilter === 'badge') return l.source_type === 'badge_bonus';
          return l.source_type.startsWith('exchange_');
        });
        const visibleLedger = ledgerExpanded ? filteredLedger : filteredLedger.slice(0, 4);
        return (
          <section className="paper-surface" aria-label="积分明细账本">
            <div className="section-head">
              <h3 className="section-title">积分账本（{filteredLedger.length} 条）</h3>
              <div style={{ display: 'flex', gap: 4 }}>
                {(
                  [
                    ['all', '全部'],
                    ['race', '周赛'],
                    ['exchange', '兑换'],
                    ['badge', '徽章'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={ledgerFilter === key ? 'btn-primary' : 'btn-secondary'}
                    style={{ padding: '3px 8px', fontSize: 11 }}
                    onClick={() => setLedgerFilter(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {visibleLedger.map((l) => (
                <div
                  key={l.ledger_id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 12.5,
                    borderBottom: '1px dashed var(--border-warm)',
                    paddingBottom: 5,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ color: 'var(--ink-secondary)' }}>{l.description}</div>
                    <div className="muted-text" style={{ fontSize: 10.5 }}>
                      {l.created_at.slice(0, 10)}
                      {l.redeem_code ? ` · 核销码 ${l.redeem_code}` : ''}
                    </div>
                  </div>
                  <strong
                    className="tabular-nums"
                    style={{
                      flexShrink: 0,
                      color: l.delta_points >= 0 ? 'var(--brand-sage-deep)' : 'var(--brand-terracotta)',
                    }}
                  >
                    {l.delta_points >= 0 ? `+${l.delta_points}` : l.delta_points}
                  </strong>
                </div>
              ))}
              {filteredLedger.length === 0 && (
                <div className="muted-text" style={{ fontSize: 12, textAlign: 'center', padding: '6px 0' }}>
                  该分类下暂无积分记录
                </div>
              )}
            </div>
            {filteredLedger.length > 4 && (
              <button
                type="button"
                className="btn-secondary"
                style={{ width: '100%', marginTop: 8, fontSize: 12 }}
                onClick={() => setLedgerExpanded((v) => !v)}
              >
                {ledgerExpanded ? '收起记录' : `展开全部 ${filteredLedger.length} 条记录`}
              </button>
            )}
          </section>
        );
      })()}

      {/* 双区隔离与单区一键总开关 */}
      <ComplianceInspector
        status={complianceStatus}
        toggling={busy}
        onToggleSingleZone={onToggleSingleZone}
      />
    </>
  );
}
