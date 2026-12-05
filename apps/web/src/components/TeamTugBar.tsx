import { Flag } from 'lucide-react';
import type { TeamStanding } from '@pony-run/shared';

interface TeamTugBarProps {
  singleZoneMode: boolean;
  myTeam: TeamStanding;
  rivalTeam: TeamStanding;
}

export function TeamTugBar({ singleZoneMode, myTeam, rivalTeam }: TeamTugBarProps) {
  const total = Math.max(1, myTeam.total_steps + rivalTeam.total_steps);
  const myPct = Math.max(25, Math.min(75, Math.round((myTeam.total_steps / total) * 100)));

  return (
    <section className="paper-surface" aria-label="本周阵营拉锯条" style={{ padding: '12px 14px' }}>
      <div className="section-head" style={{ marginBottom: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Flag size={15} color="#E06D44" />
          <span style={{ fontWeight: 700, fontSize: 13 }}>本周阵营拉锯赛</span>
        </div>
        <span className={`pill-badge ${singleZoneMode ? 'honey' : 'sage'}`}>
          {singleZoneMode ? '单区境内模式' : '省市 + 特邀联队'}
        </span>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 12,
          fontWeight: 600,
          marginBottom: 6,
        }}
      >
        <span>
          {myTeam.flag_code} {myTeam.team_name} ·{' '}
          <span className="tabular-nums">{(myTeam.total_steps / 10000).toFixed(1)}万步</span>
        </span>
        <span style={{ color: 'var(--ink-secondary)' }}>
          <span className="tabular-nums">{(rivalTeam.total_steps / 10000).toFixed(1)}万步</span> ·{' '}
          {rivalTeam.flag_code} {rivalTeam.team_name}
        </span>
      </div>

      <div
        style={{
          height: 10,
          borderRadius: 999,
          overflow: 'hidden',
          display: 'flex',
          background: '#E8DFD1',
        }}
      >
        <div
          style={{
            width: `${myPct}%`,
            background: 'var(--brand-terracotta)',
            transition: 'width 350ms ease',
          }}
        />
        <div
          style={{
            flex: 1,
            background: 'var(--brand-sage)',
          }}
        />
      </div>
    </section>
  );
}
