import { useState } from 'react';
import {
  Activity,
  Gift,
  Palette,
  Shield,
  Tv,
  CheckCircle2,
  Pencil,
} from 'lucide-react';
import {
  DAILY_EFFECTIVE_STEP_CAP,
  HARVEST_BOX_NODES,
  PONY_SKIN_SETS,
  SKIN_SLOT_LABELS,
  type HealthSource,
  type SkinOutfitSet,
  type SkinSlot,
  type StableOverviewResponse,
} from '@pony-run/shared';
import { PonyStage3D, type PonyActionMode } from '../components/PonyStage3D';
import { TeamTugBar } from '../components/TeamTugBar';

interface StableTabProps {
  overview: StableOverviewResponse;
  onSyncSteps: (rawSteps: number, source: HealthSource) => Promise<void>;
  onClaimBox: (boxKey: 'morning' | 'noon' | 'evening') => Promise<void>;
  onActivateRestDay: () => Promise<void>;
  onEquipOrUnlockSkin: (skinSet: SkinOutfitSet, isUnlocked: boolean) => Promise<void>;
  onEquipSlot: (slot: SkinSlot, value: string) => Promise<void>;
  onClaimRewardAd: () => Promise<void>;
  onRenamePony: (ponyName: string) => Promise<void>;
}

export function StableTab({
  overview,
  onSyncSteps,
  onClaimBox,
  onActivateRestDay,
  onEquipOrUnlockSkin,
  onEquipSlot,
  onClaimRewardAd,
  onRenamePony,
}: StableTabProps) {
  const { user, pony, today, emotionBubble, weeklyProgress, teamTug } = overview;
  const [customSteps, setCustomSteps] = useState(String(Math.max(today.raw_steps + 2500, 8500)));
  const [busy, setBusy] = useState(false);
  const [actionMode, setActionMode] = useState<PonyActionMode>('Idle');
  const [activeSlot, setActiveSlot] = useState<SkinSlot>('coat');
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(pony.pony_name);

  const unlockedSets = PONY_SKIN_SETS.filter((s) => pony.unlocked_skin_ids.includes(s.set_id));

  const capRatio = Math.min(100, Math.round((today.effective_steps / DAILY_EFFECTIVE_STEP_CAP) * 100));
  const excessSteps = Math.max(0, today.raw_steps - DAILY_EFFECTIVE_STEP_CAP);

  const runAction = async (fn: () => Promise<void>, anim: PonyActionMode | false = false) => {
    setBusy(true);
    if (anim) setActionMode(anim);
    try {
      await fn();
    } finally {
      setBusy(false);
      if (anim) {
        setTimeout(() => setActionMode('Idle'), 1500);
      }
    }
  };

  return (
    <>
      <TeamTugBar
        singleZoneMode={teamTug.singleZoneMode}
        myTeam={teamTug.myTeam}
        rivalTeam={teamTug.rivalTeam}
      />

      {/* 牧场主舞台与生活化情绪气泡 */}
      <section className="paper-surface" aria-label="我的马厩牧场">
        <div className="section-head">
          <div>
            {editingName ? (
              <form
                style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}
                onSubmit={async (e) => {
                  e.preventDefault();
                  const trimmed = nameDraft.trim();
                  if (!trimmed) return;
                  await runAction(async () => {
                    await onRenamePony(trimmed);
                    setEditingName(false);
                  });
                }}
              >
                <input
                  type="text"
                  maxLength={16}
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  aria-label="修改小马名字"
                  style={{
                    width: 120,
                    padding: '4px 8px',
                    borderRadius: 8,
                    border: '1px solid var(--border-strong)',
                    background: 'var(--surface-paper)',
                    fontSize: 13,
                  }}
                />
                <button type="submit" className="btn-primary" style={{ padding: '4px 10px', fontSize: 12 }} disabled={busy}>
                  保存
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ padding: '4px 8px', fontSize: 12 }}
                  onClick={() => {
                    setNameDraft(pony.pony_name);
                    setEditingName(false);
                  }}
                >
                  取消
                </button>
              </form>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <h2 className="section-title">{pony.pony_name} 的晨光马厩</h2>
                <button
                  type="button"
                  aria-label="编辑小马名字"
                  title="给小马起名"
                  onClick={() => {
                    setNameDraft(pony.pony_name);
                    setEditingName(true);
                  }}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--ink-secondary)',
                    cursor: 'pointer',
                    padding: 2,
                    display: 'inline-flex',
                  }}
                >
                  <Pencil size={13} />
                </button>
              </div>
            )}
            <div className="muted-text" style={{ fontSize: 12.5 }}>
              {user.flag_code} {user.city_name} · 连续坚持{' '}
              <strong className="tabular-nums">{user.streak_days}</strong> 天
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <span className="pill-badge sage">
              <img src="/assets/icons/item_hay.png" alt="草料" width={16} height={16} style={{ objectFit: 'contain' }} />
              <span className="tabular-nums">{pony.hay_count}</span> 草料
            </span>
            <span className="pill-badge honey">
              <img src="/assets/icons/item_coin.png" alt="风尚币" width={16} height={16} style={{ objectFit: 'contain' }} />
              <span className="tabular-nums">{pony.fashion_coins}</span> 风尚币
            </span>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
            padding: '4px 0 6px',
          }}
        >
          <PonyStage3D
            skin={pony.equipped_skin_json}
            actionMode={actionMode}
            onTapPony={() => {
              setActionMode('Celebrate');
              setTimeout(() => setActionMode('Idle'), 1600);
            }}
          />
          <div
            className="tinted-surface"
            style={{
              width: '100%',
              fontSize: 13,
              lineHeight: 1.5,
              color: 'var(--ink-primary)',
              textAlign: 'center',
            }}
          >
            “{emotionBubble}”
          </div>
        </div>

        {/* 今日步数与 12,000 步封顶防摇步器条 */}
        <div style={{ marginTop: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
            <span style={{ fontSize: 13, fontWeight: 700 }}>
              今日有效步数{' '}
              <span className="tabular-nums" style={{ fontSize: 20, color: 'var(--brand-terracotta)' }}>
                {today.effective_steps.toLocaleString('en-US')}
              </span>{' '}
              <span className="muted-text">/ 12,000 封顶</span>
            </span>
            <span className="muted-text tabular-nums" style={{ fontSize: 12 }}>
              本周耐力 {weeklyProgress.weekly_total_steps.toLocaleString('en-US')} 步
            </span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${capRatio}%` }} />
          </div>
          {excessSteps > 0 && (
            <div style={{ marginTop: 6, fontSize: 12, color: 'var(--brand-sage-deep)', fontWeight: 600 }}>
              已达 12,000 步健康封顶（原始 {today.raw_steps.toLocaleString('en-US')} 步），超出 {excessSteps.toLocaleString('en-US')} 步已折算为 +{today.excess_coins_awarded} 纯外观风尚币
            </div>
          )}
        </div>

        {/* 步数同步器（模拟 HealthKit / Health Connect） */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
          <button
            type="button"
            className="btn-primary"
            style={{ flex: '1 1 auto', fontSize: 13 }}
            disabled={busy}
            onClick={() => runAction(() => onSyncSteps(today.raw_steps + 2500, 'healthkit'), 'Trot')}
          >
            <Activity size={14} />
            同步步数 +2,500
          </button>
          <div style={{ display: 'flex', gap: 4, flex: '1 1 170px' }}>
            <input
              type="number"
              min={0}
              max={60000}
              value={customSteps}
              onChange={(e) => setCustomSteps(e.target.value)}
              aria-label="自定义今日总步数"
              style={{
                flex: 1,
                minWidth: 0,
                padding: '6px 10px',
                borderRadius: 999,
                border: '1px solid var(--border-strong)',
                background: 'var(--surface-paper)',
                fontSize: 13,
              }}
            />
            <button
              type="button"
              className="btn-secondary"
              disabled={busy}
              onClick={() =>
                runAction(() => onSyncSteps(Number(customSteps) || 0, 'health_connect'), 'Trot')
              }
            >
              写入同步
            </button>
          </div>
        </div>
      </section>

      {/* 早中晚三段收菜宝箱节点 */}
      <section className="paper-surface" aria-label="早中晚三段收菜节点">
        <div className="section-head">
          <h3 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Gift size={17} color="#E06D44" />
            早中晚三段牧草收割
          </h3>
          <span className="muted-text" style={{ fontSize: 12 }}>每天散步 3 次点收</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          {HARVEST_BOX_NODES.map((node) => {
            const claimed = (today.boxes_claimed_mask & node.bit) !== 0;
            const reached = today.raw_steps >= node.steps;
            return (
              <div
                key={node.key}
                className="tinted-surface"
                style={{
                  padding: '10px 8px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 6,
                  border: reached && !claimed ? '1.5px solid var(--brand-terracotta)' : undefined,
                }}
              >
                <div>
                  <img
                    src={`/assets/icons/box_${node.key}.png`}
                    alt={node.label}
                    width={46}
                    height={46}
                    style={{ display: 'block', margin: '0 auto 4px', objectFit: 'contain' }}
                  />
                  <div style={{ fontWeight: 700, fontSize: 13, textAlign: 'center' }}>{node.label}</div>
                  <div className="muted-text" style={{ fontSize: 11, textAlign: 'center' }}>{node.windowLabel}</div>
                  <div style={{ fontSize: 11.5, marginTop: 4, fontWeight: 600, color: 'var(--brand-sage-deep)', textAlign: 'center' }}>
                    +{node.hay}草料 · +{node.coins}币
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy || claimed || !reached}
                  className={claimed ? 'btn-secondary' : reached ? 'btn-primary' : 'btn-secondary'}
                  style={{ width: '100%', padding: '6px 4px', fontSize: 12 }}
                  onClick={() => runAction(() => onClaimBox(node.key), 'Celebrate')}
                >
                  {claimed ? (
                    <>
                      <CheckCircle2 size={13} /> 已收
                    </>
                  ) : reached ? (
                    '点收草料'
                  ) : (
                    `差${(node.steps - today.raw_steps).toLocaleString('en-US')}`
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* 防断签小马休养日 */}
        <div
          style={{
            marginTop: 12,
            paddingTop: 12,
            borderTop: '1px solid var(--border-warm)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <img
              src="/assets/icons/item_rest_ticket.png"
              alt="休养日"
              width={32}
              height={32}
              style={{ objectFit: 'contain', flexShrink: 0 }}
            />
            <div>
              <div style={{ fontWeight: 700, fontSize: 13 }}>
                防断签「小马休养日」
                <span className="muted-text" style={{ fontWeight: 500, marginLeft: 6 }}>
                  剩余 {user.rest_days_left} 次
                </span>
              </div>
              <div className="muted-text" style={{ fontSize: 11.5 }}>
                下雨/加班/带娃忙不过来时一键保连胜，不破罐破摔
              </div>
            </div>
          </div>
          <button
            type="button"
            className={today.is_rest_day ? 'btn-sage' : 'btn-secondary'}
            style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
            disabled={busy || today.is_rest_day || user.rest_days_left <= 0}
            onClick={() => runAction(onActivateRestDay)}
          >
            {today.is_rest_day ? '今日休养中' : '启用休养'}
          </button>
        </div>
      </section>

      {/* 统一底马 10 套纯外观换装衣橱 */}
      <section className="paper-surface" aria-label="小马纯外观换装衣橱">
        <div className="section-head">
          <h3 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Palette size={17} color="#E06D44" />
            统一底马衣橱（10 套纯外观）
          </h3>
          <span className="pill-badge sage">
            <Shield size={12} /> 零属性公平竞技
          </span>
        </div>

        {/* 5槽位自由混搭条 */}
        <div className="tinted-surface" style={{ marginBottom: 10, padding: 10 }}>
          <div style={{ display: 'flex', gap: 4, overflowX: 'auto', marginBottom: 8 }}>
            {(Object.keys(SKIN_SLOT_LABELS) as SkinSlot[]).map((slot) => (
              <button
                key={slot}
                type="button"
                className={`segmented-btn ${activeSlot === slot ? 'active' : ''}`}
                style={{ padding: '4px 8px', fontSize: 11.5 }}
                onClick={() => setActiveSlot(slot)}
              >
                {SKIN_SLOT_LABELS[slot]}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {unlockedSets.map((s) => {
              const slotValue = s.slots[activeSlot];
              const selected = pony.equipped_skin_json[activeSlot] === slotValue;
              return (
                <button
                  key={`${activeSlot}-${s.set_id}`}
                  type="button"
                  disabled={busy || selected}
                  className={selected ? 'btn-sage' : 'btn-secondary'}
                  style={{ padding: '4px 10px', fontSize: 11.5 }}
                  onClick={() => runAction(() => onEquipSlot(activeSlot, slotValue), 'Celebrate')}
                >
                  {s.name} · {SKIN_SLOT_LABELS[activeSlot]}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
          {PONY_SKIN_SETS.map((set) => {
            const isUnlocked = pony.unlocked_skin_ids.includes(set.set_id);
            const isEquipped =
              pony.equipped_skin_json.coat === set.slots.coat &&
              pony.equipped_skin_json.background === set.slots.background;

            return (
              <div
                key={set.set_id}
                className="tinted-surface"
                style={{
                  padding: 10,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 8,
                  border: isEquipped ? '1.5px solid var(--brand-terracotta)' : undefined,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 12,
                      overflow: 'hidden',
                      flexShrink: 0,
                      background: `linear-gradient(180deg, ${set.palette.backgroundSkyTop}, ${set.palette.backgroundMeadow})`,
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    <img
                      src={`/assets/skins/${set.set_id}.png`}
                      alt={set.name}
                      width={48}
                      height={48}
                      style={{ objectFit: 'contain', display: 'block' }}
                    />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>{set.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--ink-secondary)' }}>
                      {isUnlocked
                        ? '已拥有'
                        : set.unlock_type === 'fashion_coins'
                          ? `${set.unlock_cost} 风尚币`
                          : `${set.unlock_cost} 积分`}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy || isEquipped}
                  className={isEquipped ? 'btn-sage' : isUnlocked ? 'btn-secondary' : 'btn-primary'}
                  style={{ width: '100%', padding: '5px 8px', fontSize: 12 }}
                  onClick={() => runAction(() => onEquipOrUnlockSkin(set, isUnlocked), 'Celebrate')}
                >
                  {isEquipped ? '穿搭中' : isUnlocked ? '立即穿戴' : '解锁并穿戴'}
                </button>
              </div>
            );
          })}
        </div>

        {/* 可选非强制激励视频入口 */}
        <div
          style={{
            marginTop: 12,
            paddingTop: 10,
            borderTop: '1px solid var(--border-warm)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <span className="muted-text" style={{ fontSize: 12 }}>
            软件本体零开屏硬广 · 仅可选看激励视频补领风尚币
          </span>
          <button
            type="button"
            className="btn-secondary"
            style={{ fontSize: 12, whiteSpace: 'nowrap' }}
            disabled={busy}
            onClick={() => runAction(onClaimRewardAd)}
          >
            <Tv size={13} /> +60 风尚币
          </button>
        </div>
      </section>
    </>
  );
}
