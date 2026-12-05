import { Globe2, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { ComplianceStatus } from '@pony-run/shared';

interface ComplianceInspectorProps {
  status: ComplianceStatus | null;
  toggling: boolean;
  onToggleSingleZone: (enabled: boolean) => void;
}

/**
 * 双区隔离与跨境合规总控面板（含一键切换单区模式总开关）
 */
export function ComplianceInspector({
  status,
  toggling,
  onToggleSingleZone,
}: ComplianceInspectorProps) {
  if (!status) return null;

  const pct = Math.min(100, Math.round((status.annual_outbound_user_count / status.hard_limit) * 100));

  return (
    <section className="paper-surface" aria-label="双区合规隔离控制台">
      <div className="section-head">
        <h3 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <ShieldCheck size={17} color="#4C8B5C" />
          数据双区隔离与合规网关
        </h3>
        <span className={`pill-badge ${status.single_zone_mode ? 'honey' : 'sage'}`}>
          {status.single_zone_mode ? '单区纯国内模式' : '双区最小化网关'}
        </span>
      </div>

      <div className="tinted-surface" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ color: 'var(--ink-secondary)' }}>国内核心区 PII（手机/OpenID/GPS/体重）</span>
          <strong style={{ color: 'var(--brand-sage-deep)' }}>100% 锁死境内</strong>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ color: 'var(--ink-secondary)' }}>海外明信片进国内广场</span>
          <strong>强制先审后显（待审 {status.pending_cn_audit_count} 条）</strong>
        </div>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span style={{ color: 'var(--ink-secondary)' }}>当年累计公开出境脱敏人数</span>
            <strong className="tabular-nums">
              {status.annual_outbound_user_count.toLocaleString('en-US')} /{' '}
              {status.hard_limit.toLocaleString('en-US')}
            </strong>
          </div>
          <div className="progress-track">
            <div
              className={`progress-fill ${status.near_threshold ? 'terracotta' : ''}`}
              style={{ width: `${Math.max(4, pct)}%` }}
            />
          </div>
          {status.near_threshold && (
            <div style={{ marginTop: 4, color: 'var(--brand-terracotta-deep)', display: 'flex', alignItems: 'center', gap: 4 }}>
              <ShieldAlert size={13} />
              已接近 10 万法定阈值，请提前启动标准合同备案
            </div>
          )}
        </div>
      </div>

      <div
        style={{
          marginTop: 10,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
        }}
      >
        <div>
          <div style={{ fontWeight: 700, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 5 }}>
            <Globe2 size={15} color="#E06D44" />
            一键切换单区模式总开关
          </div>
          <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
            开启后即时切断海外明信片与境外战队跨境显示
          </div>
        </div>
        <button
          type="button"
          className={status.single_zone_mode ? 'btn-primary' : 'btn-secondary'}
          disabled={toggling}
          onClick={() => onToggleSingleZone(!status.single_zone_mode)}
        >
          {status.single_zone_mode ? '已开启单区 · 点击恢复双区' : '切为单区模式'}
        </button>
      </div>
    </section>
  );
}
