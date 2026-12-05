import { useState } from 'react';
import { Footprints, Share2, SmilePlus, Sparkles, UserPlus, Check } from 'lucide-react';
import {
  PRESET_STICKERS,
  renderCaptionTemplate,
  renderStickerLabel,
  type GlobalPostcard,
  type SupportedLocale,
} from '@pony-run/shared';
import { PonyCanvas } from './PonyCanvas';

interface PolaroidCardProps {
  postcard: GlobalPostcard;
  locale: SupportedLocale;
  isFollowed: boolean;
  isSelf: boolean;
  onSendSticker: (postcardId: string, stickerId: string) => void;
  onSendGrass: (postcardId: string) => void;
  onToggleBuddy: (targetUidHash: string) => void;
  onSharePoster: (postcard: GlobalPostcard) => void;
}

export function PolaroidCard({
  postcard,
  locale,
  isFollowed,
  isSelf,
  onSendSticker,
  onSendGrass,
  onToggleBuddy,
  onSharePoster,
}: PolaroidCardProps) {
  const [showPicker, setShowPicker] = useState(false);

  const activeStickers = Object.entries(postcard.sticker_counts_json)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);

  return (
    <article
      className="paper-surface"
      style={{
        padding: '12px 12px 14px',
        boxShadow: 'var(--shadow-polaroid)',
        borderRadius: 18,
      }}
    >
      {/* 顶部作者栏：仅展示脱敏昵称与城市坐标（严禁经纬度） */}
      <div className="section-head" style={{ marginBottom: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 12,
              overflow: 'hidden',
              background: 'var(--surface-tinted)',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <PonyCanvas skin={postcard.pony_skin_snapshot} size={34} compact withBackground={false} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700, fontSize: 14 }}>
              <span>{postcard.author_nickname}</span>
              {postcard.is_kol_post && <span className="pill-badge honey">KOC跑团</span>}
            </div>
            <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
              {postcard.flag_code} {postcard.city_name} ·{' '}
              <span className="tabular-nums">{postcard.created_at.slice(0, 10)}</span>
            </div>
          </div>
        </div>

        {!isSelf && (
          <button
            type="button"
            className={isFollowed ? 'btn-sage' : 'btn-secondary'}
            style={{ padding: '5px 10px', fontSize: 12 }}
            onClick={() => onToggleBuddy(postcard.author_uid_hash)}
          >
            {isFollowed ? <Check size={13} /> : <UserPlus size={13} />}
            {isFollowed ? '互督搭子' : '加搭子'}
          </button>
        )}
      </div>

      {/* 拍立得相框主体 */}
      <div
        style={{
          background: '#FFFFFF',
          border: '1px solid rgba(45,38,32,0.08)',
          borderRadius: 12,
          padding: '8px 8px 12px',
          marginBottom: 10,
        }}
      >
        <div
          style={{
            position: 'relative',
            borderRadius: 8,
            overflow: 'hidden',
            aspectRatio: '4 / 3',
            background: 'var(--surface-tinted)',
          }}
        >
          <img
            src={postcard.image_url}
            alt={`${postcard.city_name} 步数生活明信片`}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
          <div
            style={{
              position: 'absolute',
              left: 8,
              bottom: 8,
              background: 'rgba(45, 38, 32, 0.78)',
              color: '#FFFDF8',
              borderRadius: 999,
              padding: '4px 10px',
              fontSize: 12,
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <Footprints size={13} />
            <span className="tabular-nums">{postcard.steps_count.toLocaleString('en-US')}</span> 步
          </div>
          <div
            style={{
              position: 'absolute',
              right: 8,
              bottom: 8,
              width: 52,
              height: 44,
              borderRadius: 10,
              background: 'rgba(255, 253, 248, 0.92)',
              display: 'grid',
              placeItems: 'center',
              boxShadow: '0 4px 10px rgba(0,0,0,0.16)',
            }}
          >
            <PonyCanvas skin={postcard.pony_skin_snapshot} size={46} compact withBackground={false} />
          </div>
        </div>

        <p
          style={{
            margin: '10px 4px 0',
            fontSize: 13.5,
            lineHeight: 1.5,
            color: 'var(--ink-primary)',
          }}
        >
          {renderCaptionTemplate(postcard.caption_template_id, locale)}
        </p>
      </div>

      {/* 多语言贴纸汇总气泡 */}
      {activeStickers.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
          {activeStickers.map(([sid, cnt]) => (
            <button
              key={sid}
              type="button"
              onClick={() => onSendSticker(postcard.postcard_id, sid)}
              className="pill-badge"
              style={{ border: '1px solid var(--border-warm)', cursor: 'pointer' }}
            >
              <span>{renderStickerLabel(sid, locale)}</span>
              <span className="tabular-nums" style={{ color: 'var(--brand-terracotta)', fontWeight: 700 }}>
                {cnt}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* 3个受控无障碍动作栏（贴纸夸夸 / 踩一脚送草料 / 生成海报） */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '6px 11px', fontSize: 12 }}
            onClick={() => setShowPicker((v) => !v)}
          >
            <SmilePlus size={14} />
            贴纸夸夸
          </button>
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '6px 11px', fontSize: 12, background: 'var(--surface-meadow)', borderColor: 'transparent' }}
            onClick={() => onSendGrass(postcard.postcard_id)}
          >
            <img src="/assets/icons/item_hay.png" alt="草料" width={15} height={15} style={{ objectFit: 'contain' }} />
            <span>送草料</span>
            <span className="tabular-nums" style={{ fontWeight: 700, color: '#376E45' }}>
              {postcard.grass_count}
            </span>
          </button>
        </div>

        <button
          type="button"
          className="btn-secondary"
          style={{ padding: '6px 10px', fontSize: 12 }}
          onClick={() => onSharePoster(postcard)}
        >
          <Share2 size={13} />
          海报
        </button>
      </div>

      {/* 16条预设多语言贴纸选择器 */}
      {showPicker && (
        <div className="tinted-surface" style={{ marginTop: 10, padding: 10 }}>
          <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
            <Sparkles size={12} color="#E06D44" />
            点击发送贴纸（仅传输事件 ID，对方按母语自动渲染，零翻译成本）
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {PRESET_STICKERS.map((s) => (
              <button
                key={s.id}
                type="button"
                className="btn-secondary"
                style={{ padding: '5px 9px', fontSize: 11.5 }}
                onClick={() => {
                  onSendSticker(postcard.postcard_id, s.id);
                  setShowPicker(false);
                }}
              >
                {s.emoji} {s.labels[locale]}
              </button>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}
