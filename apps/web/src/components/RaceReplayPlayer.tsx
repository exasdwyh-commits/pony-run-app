import { useEffect, useRef, useState } from 'react';
import { Award, Play, Pause, RotateCcw, Sparkles, X } from 'lucide-react';
import type { RaceReplayData } from '@pony-run/shared';
import { PonyCanvas } from './PonyCanvas';

interface RaceReplayPlayerProps {
  replay: RaceReplayData | null;
  onClose: () => void;
  onGeneratePoster: (replay: RaceReplayData) => void;
}

function interpolateProgress(keyframes: number[], ratio: number): number {
  if (keyframes.length < 2) return ratio;
  const scaled = Math.max(0, Math.min(1, ratio)) * (keyframes.length - 1);
  const idx = Math.min(keyframes.length - 2, Math.floor(scaled));
  const frac = scaled - idx;
  const a = keyframes[idx] ?? 0;
  const b = keyframes[idx + 1] ?? 1;
  return a + (b - a) * frac;
}

/**
 * 24 秒可爱周赛赛跑回放播放器（结算后随时可看，严守不强同步/非马娘IP规范）
 */
export function RaceReplayPlayer({ replay, onClose, onGeneratePoster }: RaceReplayPlayerProps) {
  const [elapsedSec, setElapsedSec] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  useEffect(() => {
    if (!replay) return;
    setElapsedSec(0);
    setPlaying(true);
    lastTsRef.current = null;
  }, [replay]);

  useEffect(() => {
    if (!replay || !playing) return;
    const step = (ts: number) => {
      if (lastTsRef.current === null) {
        lastTsRef.current = ts;
      }
      const dt = ((ts - lastTsRef.current) / 1000) * speed;
      lastTsRef.current = ts;
      setElapsedSec((prev) => {
        const next = prev + dt;
        if (next >= replay.duration_sec) {
          setPlaying(false);
          return replay.duration_sec;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      lastTsRef.current = null;
    };
  }, [replay, playing, speed]);

  if (!replay) return null;

  const finished = elapsedSec >= replay.duration_sec;
  const stageLabel =
    elapsedSec < 6
      ? '晨光公园起跑'
      : elapsedSec < 12
        ? '江畔绿道中段'
        : elapsedSec < 18
          ? '落日木桥提速'
          : '鲜花拱门冲线！';

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="周赛可爱赛跑回放">
      <div className="modal-sheet">
        <div className="section-head">
          <div>
            <h3 className="section-title">{replay.week_id} 周赛冲线回放</h3>
            <div className="muted-text" style={{ fontSize: 12 }}>
              {stageLabel} · <span className="tabular-nums">{elapsedSec.toFixed(1)}s / {replay.duration_sec}s</span>
            </div>
          </div>
          <button type="button" className="btn-secondary" style={{ padding: 6 }} onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {/* 6赛道跑道 */}
        <div
          style={{
            background: 'linear-gradient(180deg, #F6ECD8 0%, #E7F1E6 100%)',
            borderRadius: 16,
            padding: '12px 10px',
            border: '1px solid var(--border-warm)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            marginBottom: 12,
          }}
        >
          {replay.participants.map((p, idx) => {
            const pRatio = Math.min(1, elapsedSec / p.finishTimeSec);
            const progress = interpolateProgress(p.keyframes, pRatio);
            const leftPct = Math.round(progress * 78);
            const isDone = elapsedSec >= p.finishTimeSec;

            return (
              <div
                key={p.uid_hash}
                style={{
                  position: 'relative',
                  height: 44,
                  borderRadius: 12,
                  background: p.isSelf ? 'rgba(224,109,68,0.12)' : 'rgba(255,253,248,0.7)',
                  border: p.isSelf ? '1.5px solid var(--brand-terracotta)' : '1px solid rgba(45,38,32,0.06)',
                  display: 'flex',
                  alignItems: 'center',
                  padding: '0 8px',
                }}
              >
                <span style={{ fontSize: 11, fontWeight: 700, width: 18, color: 'var(--ink-secondary)' }}>
                  {idx + 1}
                </span>
                <div style={{ flex: 1, position: 'relative', height: '100%' }}>
                  <div
                    style={{
                      position: 'absolute',
                      right: 10,
                      top: 4,
                      bottom: 4,
                      borderRight: '2px dashed rgba(45,38,32,0.18)',
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      left: `${leftPct}%`,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      transition: 'left 80ms linear',
                    }}
                  >
                    <PonyCanvas
                      skin={p.skin}
                      size={36}
                      compact
                      withBackground={false}
                      trotting={playing && !isDone}
                    />
                    <span style={{ fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {p.flag_code} {p.nickname}
                    </span>
                  </div>
                </div>
                {isDone && (
                  <span className="pill-badge terracotta" style={{ fontSize: 11 }}>
                    第 {p.finishRank} 名
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* 播放控制 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              if (finished) {
                setElapsedSec(0);
                setPlaying(true);
              } else {
                setPlaying((p) => !p);
              }
            }}
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
            {finished ? '重播' : playing ? '暂停' : '继续'}
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
          >
            {speed}x 播放
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setElapsedSec(0);
              setPlaying(true);
            }}
          >
            <RotateCcw size={14} />
            从头看
          </button>
        </div>

        {/* 冲线喜报 */}
        <div className="tinted-surface" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5 }}>
              <Award size={16} color="#E06D44" />
              个人第 {replay.self_rank} 名 · 阵营贡献{' '}
              <span className="tabular-nums">{replay.team_contribution_steps.toLocaleString('en-US')}</span> 步
            </span>
            <span className="pill-badge sage">
              <Sparkles size={12} /> +{replay.earned_points} 积分
            </span>
          </div>
          <button
            type="button"
            className="btn-primary"
            onClick={() => onGeneratePoster(replay)}
          >
            一键生成「认真生活」周赛海报
          </button>
        </div>
      </div>
    </div>
  );
}
