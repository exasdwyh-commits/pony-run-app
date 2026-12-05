import { useState } from 'react';
import { Camera, Globe2, ShieldCheck } from 'lucide-react';
import type {
  EquippedSkin,
  GlobalPostcard,
  PlazaFeedTab,
  PublicUserProfile,
  RegionCode,
  RelationType,
  SupportedLocale,
} from '@pony-run/shared';
import { PolaroidCard } from '../components/PolaroidCard';
import { PostcardComposer } from '../components/PostcardComposer';

interface PlazaTabProps {
  user: PublicUserProfile;
  ponySkin: EquippedSkin;
  todaySteps: number;
  locale: SupportedLocale;
  feedTab: PlazaFeedTab;
  viewerRegion: RegionCode;
  singleZoneMode: boolean;
  items: GlobalPostcard[];
  followedHashes: string[];
  scenePresets: { id: string; label: string; url: string }[];
  onChangeTab: (tab: PlazaFeedTab) => void;
  onChangeViewerRegion: (region: RegionCode) => void;
  onSendSticker: (postcardId: string, stickerId: string) => Promise<void>;
  onSendGrass: (postcardId: string) => Promise<void>;
  onAddRelation: (targetUidHash: string, relationType: RelationType) => Promise<void>;
  onGrantConsent: () => Promise<void>;
  onCreatePostcard: (payload: {
    steps_count: number;
    image_url: string;
    caption_template_id: string;
    pony_skin_snapshot: EquippedSkin;
  }) => Promise<void>;
  onSharePoster: (postcard: GlobalPostcard) => void;
}

const FEED_TABS: { key: PlazaFeedTab; label: string }[] = [
  { key: 'global', label: '全球精选' },
  { key: 'city', label: '同城' },
  { key: 'buddy', label: '互督搭子' },
  { key: 'kol', label: '博主跑团' },
];

export function PlazaTab({
  user,
  ponySkin,
  todaySteps,
  locale,
  feedTab,
  viewerRegion,
  singleZoneMode,
  items,
  followedHashes,
  scenePresets,
  onChangeTab,
  onChangeViewerRegion,
  onSendSticker,
  onSendGrass,
  onAddRelation,
  onGrantConsent,
  onCreatePostcard,
  onSharePoster,
}: PlazaTabProps) {
  const [composerOpen, setComposerOpen] = useState(false);

  return (
    <>
      <section className="paper-surface" style={{ padding: 12 }}>
        <div className="section-head" style={{ marginBottom: 8 }}>
          <h2 className="section-title">世界步数明信片广场</h2>
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '4px 10px', fontSize: 11.5 }}
            onClick={() => onChangeViewerRegion(viewerRegion === 'CN' ? 'GLOBAL' : 'CN')}
          >
            <Globe2 size={13} />
            {viewerRegion === 'CN' ? '境内视角 (先审后显)' : '海外视角 (Global)'}
          </button>
        </div>

        <div className="segmented-tabs" role="tablist" aria-label="世界广场信息流">
          {FEED_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={feedTab === t.key}
              className={`segmented-btn ${feedTab === t.key ? 'active' : ''}`}
              onClick={() => onChangeTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div
          style={{
            marginTop: 8,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 11.5,
            color: 'var(--ink-secondary)',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <ShieldCheck size={13} color="#4C8B5C" />
            无私信 / 无长评区 · 仅支持 16 条母语贴纸与送草料
          </span>
          {singleZoneMode && <span className="pill-badge honey">单区生效中</span>}
        </div>
      </section>

      {items.length === 0 ? (
        <div className="paper-surface" style={{ textAlign: 'center', padding: '28px 16px' }}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>当前标签下暂无明信片</div>
          <div className="muted-text" style={{ marginBottom: 12 }}>
            在广场点击“加搭子”或发一张今天的城市生活明信片吧
          </div>
          <button type="button" className="btn-primary" onClick={() => setComposerOpen(true)}>
            <Camera size={15} />
            拍一张步数明信片
          </button>
        </div>
      ) : (
        items.map((pc) => (
          <PolaroidCard
            key={pc.postcard_id}
            postcard={pc}
            locale={locale}
            isSelf={pc.author_uid_hash === user.uid_hash}
            isFollowed={followedHashes.includes(pc.author_uid_hash)}
            onSendSticker={onSendSticker}
            onSendGrass={onSendGrass}
            onToggleBuddy={(hash) => onAddRelation(hash, 'buddy')}
            onSharePoster={onSharePoster}
          />
        ))
      )}

      {/* 右下角发布悬浮按钮 */}
      <button
        type="button"
        className="btn-primary"
        onClick={() => setComposerOpen(true)}
        style={{
          position: 'fixed',
          bottom: 78,
          right: 'max(16px, calc(50% - 196px))',
          zIndex: 30,
          boxShadow: 'var(--shadow-float)',
          padding: '12px 18px',
        }}
      >
        <Camera size={16} />
        发步数明信片
      </button>

      <PostcardComposer
        isOpen={composerOpen}
        stepsCount={todaySteps}
        cityName={user.city_name}
        flagCode={user.flag_code}
        ponySkin={ponySkin}
        hasConsent={Boolean(user.cross_border_consent_at)}
        singleZoneMode={singleZoneMode}
        locale={locale}
        scenePresets={scenePresets}
        onClose={() => setComposerOpen(false)}
        onGrantConsent={onGrantConsent}
        onPublish={onCreatePostcard}
      />
    </>
  );
}
