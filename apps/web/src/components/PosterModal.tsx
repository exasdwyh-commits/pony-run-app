import { useEffect, useRef, useState } from 'react';
import { Download, Share2, X } from 'lucide-react';

export interface PosterPayload {
  title: string;
  subtitle: string;
  cityLabel: string;
  stepsText: string;
  imageUrl?: string;
  highlightLine: string;
}

interface PosterModalProps {
  payload: PosterPayload | null;
  onClose: () => void;
  onShareTip: (channel: string) => void;
}

/**
 * HTML5 Canvas 离屏渲染分享海报（微信好友/朋友圈/小红书/Instagram/X）
 */
export function PosterModal({ payload, onClose, onShareTip }: PosterModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    if (!payload) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 600;
    const h = 860;
    canvas.width = w;
    canvas.height = h;

    const drawPoster = (img?: HTMLImageElement) => {
      // 暖米纸背景
      ctx.fillStyle = '#FAF6EE';
      ctx.fillRect(0, 0, w, h);

      // 顶部标签
      ctx.fillStyle = '#E06D44';
      ctx.beginPath();
      ctx.roundRect(36, 36, 136, 36, 18);
      ctx.fill();
      ctx.fillStyle = '#FFFDF8';
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText('小马快跑 · 认真生活', 48, 60);

      // 拍立得白卡片
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = 'rgba(45,38,32,0.14)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 10;
      ctx.beginPath();
      ctx.roundRect(36, 94, w - 72, 560, 20);
      ctx.fill();
      ctx.shadowColor = 'transparent';

      // 图像区
      ctx.fillStyle = '#F2DEC1';
      ctx.beginPath();
      ctx.roundRect(56, 114, w - 112, 340, 14);
      ctx.fill();
      if (img) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(56, 114, w - 112, 340, 14);
        ctx.clip();
        ctx.drawImage(img, 56, 114, w - 112, 340);
        ctx.restore();
      } else {
        ctx.fillStyle = '#4C8B5C';
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText('🐎 周赛完赛纪念赛场', 148, 290);
      }

      // 文字区
      ctx.fillStyle = '#2D2620';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText(payload.title, 60, 502);

      ctx.fillStyle = '#E06D44';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText(payload.stepsText, 60, 554);

      ctx.fillStyle = '#685D53';
      ctx.font = '20px sans-serif';
      ctx.fillText(payload.subtitle, 60, 594);

      ctx.fillStyle = '#4C8B5C';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(`${payload.cityLabel} · ${payload.highlightLine}`, 60, 628);

      // 底部邀请区
      ctx.fillStyle = '#F5EFE3';
      ctx.beginPath();
      ctx.roundRect(36, 682, w - 72, 136, 18);
      ctx.fill();
      ctx.fillStyle = '#2D2620';
      ctx.font = 'bold 21px sans-serif';
      ctx.fillText('和全球跑友一起走路养小马', 60, 734);
      ctx.fillStyle = '#685D53';
      ctx.font = '17px sans-serif';
      ctx.fillText('不内卷 · 不焦虑 · 每日封顶 12,000 步', 60, 770);

      // 模拟二维码徽记
      ctx.fillStyle = '#2D2620';
      ctx.beginPath();
      ctx.roundRect(w - 144, 706, 86, 86, 12);
      ctx.fill();
      ctx.fillStyle = '#FFFDF8';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText('扫码加入', w - 131, 754);

      setDataUrl(canvas.toDataURL('image/png'));
    };

    if (payload.imageUrl) {
      const img = new Image();
      img.onload = () => drawPoster(img);
      img.onerror = () => drawPoster();
      img.src = payload.imageUrl;
    } else {
      drawPoster();
    }
  }, [payload]);

  if (!payload) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="生成分享海报">
      <div className="modal-sheet">
        <div className="section-head">
          <h3 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Share2 size={18} color="#E06D44" />
            分享海报已生成
          </h3>
          <button type="button" className="btn-secondary" style={{ padding: 6 }} onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <canvas ref={canvasRef} style={{ display: 'none' }} />
        {dataUrl && (
          <img
            src={dataUrl}
            alt="生成的分享海报"
            style={{
              width: '100%',
              borderRadius: 16,
              border: '1px solid var(--border-warm)',
              display: 'block',
              marginBottom: 12,
            }}
          />
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8, marginBottom: 10 }}>
          <a
            href={dataUrl}
            download="pony-run-poster.png"
            className="btn-primary"
            style={{ textDecoration: 'none' }}
          >
            <Download size={15} />
            保存海报 PNG
          </a>
          <button
            type="button"
            className="btn-sage"
            onClick={() => onShareTip('微信朋友圈 / 微信好友')}
          >
            分享到微信
          </button>
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          {(['小红书', 'Instagram', 'X'] as const).map((channel) => (
            <button
              key={channel}
              type="button"
              className="btn-secondary"
              style={{ flex: 1, fontSize: 12 }}
              onClick={() => onShareTip(channel)}
            >
              {channel}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
