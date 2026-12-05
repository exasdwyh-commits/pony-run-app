import { resolveEquippedPalette, type EquippedSkin } from '@pony-run/shared';

interface PonyCanvasProps {
  skin: EquippedSkin;
  size?: number;
  trotting?: boolean;
  compact?: boolean;
  withBackground?: boolean;
}

/**
 * 原创统一底马矢量渲染组件（绘本治愈比例，非拟人马娘风）
 * 严格渲染 5 槽位纯外观换装，不包含任何属性指标。
 */
export function PonyCanvas({
  skin,
  size = 188,
  trotting = false,
  compact = false,
  withBackground = true,
}: PonyCanvasProps) {
  const palette = resolveEquippedPalette(skin);
  const animClass = trotting ? 'pony-trotting' : 'pony-idle';

  return (
    <svg
      width={size}
      height={compact ? size : Math.round(size * 0.78)}
      viewBox="0 0 260 200"
      role="img"
      aria-label="小马形象"
      style={{ display: 'block', overflow: 'visible' }}
    >
      {withBackground && (
        <g>
          <defs>
            <linearGradient id={`sky-${skin.background}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={palette.backgroundSkyTop} />
              <stop offset="100%" stopColor={palette.backgroundSkyBottom} />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="260" height="200" rx="22" fill={`url(#sky-${skin.background})`} />
          {skin.background === 'bg_starry_camp' ? (
            <g fill="#F9E076" opacity="0.9">
              <circle cx="38" cy="34" r="2.2" />
              <circle cx="92" cy="24" r="1.6" />
              <circle cx="195" cy="30" r="2.5" />
              <circle cx="228" cy="52" r="1.5" />
              <path d="M214 26 A10 10 0 1 0 226 38 A8 8 0 1 1 214 26 Z" />
            </g>
          ) : (
            <circle cx="212" cy="40" r="20" fill="#FFD98E" opacity="0.72" />
          )}
          <path
            d="M0 138 Q65 122 135 134 T260 128 L260 200 L0 200 Z"
            fill={palette.backgroundMeadow}
            opacity="0.38"
          />
          <path
            d="M0 150 Q90 138 175 150 T260 144 L260 200 L0 200 Z"
            fill={palette.backgroundMeadow}
          />
          <rect x="18" y="138" width="6" height="26" rx="2" fill="#E8D8BE" />
          <rect x="234" y="136" width="6" height="28" rx="2" fill="#E8D8BE" />
          <rect x="14" y="144" width="232" height="5" rx="2.5" fill="#F2E5CE" opacity="0.85" />
        </g>
      )}

      {/* 地面柔影 */}
      <ellipse cx="132" cy="172" rx="48" ry="8" fill="rgba(45,38,32,0.16)" />

      {/* 小马主体 */}
      <g className={animClass} style={{ transformOrigin: '130px 140px' }}>
        {/* 尾巴 */}
        <path
          d="M84 114 Q52 106 54 138 Q62 148 76 136 Q74 124 88 122 Z"
          fill={palette.mane}
        />
        <path d="M80 116 Q60 115 62 134" stroke={palette.maneHighlight} strokeWidth="3.5" fill="none" strokeLinecap="round" />

        {/* 后腿（内侧暗面） */}
        <rect x="92" y="130" width="12" height="36" rx="6" fill={palette.coatShade} />
        <rect x="150" y="130" width="12" height="36" rx="6" fill={palette.coatShade} />

        {/* 身体 */}
        <rect x="84" y="102" width="84" height="44" rx="22" fill={palette.coat} />
        <path d="M90 132 Q126 144 162 132" stroke={palette.coatShade} strokeWidth="6" fill="none" strokeLinecap="round" opacity="0.55" />

        {/* 前后外侧腿与小马蹄 */}
        <rect x="102" y="132" width="13" height="38" rx="6.5" fill={palette.coat} />
        <rect x="102" y="162" width="13" height="8" rx="4" fill={palette.mane} />
        <rect x="142" y="132" width="13" height="38" rx="6.5" fill={palette.coat} />
        <rect x="142" y="162" width="13" height="8" rx="4" fill={palette.mane} />

        {/* 脖子与头部 */}
        <path d="M142 114 L152 74 L176 80 L166 120 Z" fill={palette.coat} />
        {/* 脖颈鬃毛 */}
        <path
          d="M140 108 Q133 90 144 74 Q152 62 164 64 L156 88 Q148 100 148 112 Z"
          fill={palette.mane}
        />

        {/* 马鞍与饰边 */}
        <path
          d="M108 102 Q128 112 148 102 L146 122 Q128 128 110 122 Z"
          fill={palette.saddle}
        />
        <path
          d="M112 106 Q128 114 144 106"
          stroke={palette.saddleTrim}
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
        />

        {/* 圆润可爱头部（绘本感） */}
        <ellipse cx="173" cy="76" rx="23" ry="19" fill={palette.coat} />
        {/* 柔和鼻吻 */}
        <ellipse cx="188" cy="80" rx="12" ry="10" fill={palette.coatShade} opacity="0.55" />
        {/* 耳朵 */}
        <path d="M156 62 L152 46 L166 56 Z" fill={palette.coat} />
        <path d="M156 59 L154 50 L162 56 Z" fill="#F2B8B5" />
        <path d="M168 60 L170 44 L179 56 Z" fill={palette.coat} />

        {/* 额前刘海鬃毛 */}
        <path
          d="M158 60 Q174 52 184 64 Q173 68 164 67 Z"
          fill={palette.maneHighlight}
        />

        {/* 温柔大眼 & 高光 & 腮红 */}
        <circle cx="174" cy="73" r="3.6" fill="#2D2620" />
        <circle cx="175.2" cy="71.6" r="1.3" fill="#FFFFFF" />
        <ellipse cx="169" cy="81" rx="4.5" ry="2.6" fill="#F29B8E" opacity="0.6" />
        {/* 微笑与小鼻孔 */}
        <circle cx="192" cy="78" r="1.4" fill="#685D53" />
        <path d="M184 85 Q189 88 193 84" stroke="#685D53" strokeWidth="1.6" fill="none" strokeLinecap="round" />

        {/* 配饰槽位渲染 */}
        {skin.accessory === 'acc_daisy' && (
          <g transform="translate(154,55)">
            <circle cx="0" cy="-4" r="3" fill="#FFFDF8" />
            <circle cx="4" cy="0" r="3" fill="#FFFDF8" />
            <circle cx="0" cy="4" r="3" fill="#FFFDF8" />
            <circle cx="-4" cy="0" r="3" fill="#FFFDF8" />
            <circle cx="0" cy="0" r="2.6" fill="#F5C451" />
          </g>
        )}
        {skin.accessory === 'acc_scarf_plaid' && (
          <g>
            <path d="M148 98 Q162 106 172 95 L170 105 Q158 113 146 104 Z" fill={palette.accessory} />
            <path d="M148 103 L139 116 L149 117 Z" fill={palette.accessory} />
          </g>
        )}
        {skin.accessory === 'acc_petal_crown' && (
          <g fill={palette.accessory}>
            <circle cx="160" cy="57" r="3.8" />
            <circle cx="168" cy="55" r="4.2" />
            <circle cx="176" cy="57" r="3.8" />
          </g>
        )}
        {skin.accessory === 'acc_straw_hat' && (
          <g transform="translate(166,55)">
            <ellipse cx="0" cy="2" rx="18" ry="4.5" fill={palette.accessory} />
            <path d="M-10 2 Q-8 -9 0 -9 Q8 -9 10 2 Z" fill={palette.accessory} />
            <rect x="-10" y="-1" width="20" height="2.6" fill="#4C8B5C" />
          </g>
        )}
        {skin.accessory === 'acc_sunglasses' && (
          <g transform="translate(169,70)">
            <rect x="0" y="0" width="12" height="7" rx="2.5" fill={palette.accessory} />
            <line x1="-10" y1="3" x2="0" y2="3" stroke={palette.accessory} strokeWidth="1.8" />
          </g>
        )}
        {skin.accessory === 'acc_sailor_kerchief' && (
          <path d="M147 97 L166 95 L154 114 Z" fill={palette.accessory} />
        )}
        {skin.accessory === 'acc_bell_ribbon' && (
          <g>
            <path d="M148 97 Q160 103 170 95" stroke={palette.saddle} strokeWidth="3.2" fill="none" />
            <circle cx="163" cy="102" r="4.2" fill={palette.accessory} />
          </g>
        )}
        {skin.accessory === 'acc_clover_pin' && (
          <g transform="translate(154,56)" fill={palette.accessory}>
            <circle cx="-2.5" cy="-2.5" r="2.8" />
            <circle cx="2.5" cy="-2.5" r="2.8" />
            <circle cx="0" cy="2.2" r="2.8" />
          </g>
        )}
        {skin.accessory === 'acc_lantern_tag' && (
          <g transform="translate(162,102)">
            <rect x="-4" y="0" width="8" height="10" rx="3" fill={palette.accessory} />
            <circle cx="0" cy="5" r="2.2" fill="#FFFDF8" />
          </g>
        )}
        {skin.accessory === 'acc_laurel_wreath' && (
          <g fill={palette.accessory}>
            <ellipse cx="158" cy="56" rx="4.5" ry="2.5" transform="rotate(-25 158 56)" />
            <ellipse cx="166" cy="54" rx="4.5" ry="2.5" />
            <ellipse cx="174" cy="56" rx="4.5" ry="2.5" transform="rotate(25 174 56)" />
          </g>
        )}
      </g>
    </svg>
  );
}
