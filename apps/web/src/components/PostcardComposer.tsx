import { useState, type ChangeEvent } from 'react';
import { Camera, ShieldCheck, Upload, X } from 'lucide-react';
import {
  POSTCARD_CAPTION_TEMPLATES,
  type EquippedSkin,
  type SupportedLocale,
} from '@pony-run/shared';

interface PostcardComposerProps {
  isOpen: boolean;
  stepsCount: number;
  cityName: string;
  flagCode: string;
  ponySkin: EquippedSkin;
  hasConsent: boolean;
  singleZoneMode: boolean;
  locale: SupportedLocale;
  scenePresets: { id: string; label: string; url: string }[];
  onClose: () => void;
  onGrantConsent: () => Promise<void>;
  onPublish: (payload: {
    steps_count: number;
    image_url: string;
    caption_template_id: string;
    pony_skin_snapshot: EquippedSkin;
  }) => Promise<void>;
}

export function PostcardComposer({
  isOpen,
  stepsCount,
  cityName,
  flagCode,
  ponySkin,
  hasConsent,
  singleZoneMode,
  locale,
  scenePresets,
  onClose,
  onGrantConsent,
  onPublish,
}: PostcardComposerProps) {
  const [selectedImage, setSelectedImage] = useState(scenePresets[0]?.url ?? '');
  const [captionId, setCaptionId] = useState(POSTCARD_CAPTION_TEMPLATES[0]!.id);
  const [submitting, setSubmitting] = useState(false);
  const [showConsentPrompt, setShowConsentPrompt] = useState(false);

  if (!isOpen) return null;

  const activeImage = selectedImage || scenePresets[0]?.url || '';

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSelectedImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePublishClick = async () => {
    if (!hasConsent && !singleZoneMode) {
      setShowConsentPrompt(true);
      return;
    }
    setSubmitting(true);
    try {
      await onPublish({
        steps_count: stepsCount,
        image_url: activeImage,
        caption_template_id: captionId,
        pony_skin_snapshot: ponySkin,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleConsentAndPublish = async () => {
    setSubmitting(true);
    try {
      await onGrantConsent();
      setShowConsentPrompt(false);
      await onPublish({
        steps_count: stepsCount,
        image_url: activeImage,
        caption_template_id: captionId,
        pony_skin_snapshot: ponySkin,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="发布步数生活明信片">
      <div className="modal-sheet">
        <div className="section-head">
          <h3 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Camera size={18} color="#E06D44" />
            拍一张步数明信片
          </h3>
          <button type="button" className="btn-secondary" style={{ padding: 6 }} onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {showConsentPrompt ? (
          <div className="tinted-surface" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--brand-sage-deep)' }}>
              <ShieldCheck size={18} />
              首次公开明信片 · 隐私告知与单独同意
            </div>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
              为守护您的数据安全：您的手机号、微信 OpenID、身高体重与精确 GPS 经纬度<strong>100% 锁死境内服务器，永不进入跨境同步队列</strong>。公开明信片仅携带脱敏后的昵称、小马外观、城市级标签（{flagCode} {cityName}）、今日步数与过审照片。
            </p>
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <button
                type="button"
                className="btn-secondary"
                style={{ flex: 1 }}
                onClick={() => setShowConsentPrompt(false)}
              >
                暂不公开
              </button>
              <button
                type="button"
                className="btn-primary"
                style={{ flex: 1 }}
                disabled={submitting}
                onClick={handleConsentAndPublish}
              >
                {submitting ? '提交中...' : '单独同意并发布'}
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>
                选择真实生活照片或本地上传（自动套用拍立得边框）
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                {scenePresets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setSelectedImage(preset.url)}
                    style={{
                      padding: 0,
                      borderRadius: 10,
                      overflow: 'hidden',
                      border:
                        activeImage === preset.url
                          ? '2px solid var(--brand-terracotta)'
                          : '1px solid var(--border-warm)',
                      cursor: 'pointer',
                      aspectRatio: '1',
                    }}
                  >
                    <img
                      src={preset.url}
                      alt={preset.label}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  </button>
                ))}
              </div>
              <label
                className="btn-secondary"
                style={{ marginTop: 8, width: '100%', justifyContent: 'center' }}
              >
                <Upload size={14} />
                从相册选图（自动去除定位 EXIF）
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />
              </label>
            </div>

            {activeImage && (
              <div style={{ borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border-warm)', aspectRatio: '16 / 10' }}>
                <img
                  src={activeImage}
                  alt="明信片预览"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </div>
            )}

            <div>
              <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>生活状态配文模板</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {POSTCARD_CAPTION_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setCaptionId(tpl.id)}
                    style={{
                      textAlign: 'left',
                      padding: '8px 10px',
                      borderRadius: 12,
                      border:
                        captionId === tpl.id
                          ? '1.5px solid var(--brand-terracotta)'
                          : '1px solid var(--border-warm)',
                      background: captionId === tpl.id ? 'var(--surface-warm-peach)' : 'var(--surface-paper)',
                      fontSize: 12.5,
                      cursor: 'pointer',
                    }}
                  >
                    {tpl.labels[locale]}
                  </button>
                ))}
              </div>
            </div>

            <div className="tinted-surface" style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
              自动附带：今日 <strong className="tabular-nums">{stepsCount.toLocaleString('en-US')}</strong> 步 · {flagCode} {cityName}（不暴露经纬度）· 安全机审保护
            </div>

            <button
              type="button"
              className="btn-primary"
              disabled={submitting}
              onClick={handlePublishClick}
            >
              {submitting ? '机审并发布中...' : '生成拍立得明信片并发布'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
