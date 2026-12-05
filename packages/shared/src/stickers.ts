import type { SupportedLocale } from './types.js';

export interface PresetSticker {
  id: string;
  emoji: string;
  tone: 'warm' | 'playful';
  labels: Record<SupportedLocale, string>;
}

/**
 * 16 条预设多语言无障碍轻互动贴纸：
 * 仅传输事件 ID（如 s05），客户端按接收方母语自动渲染，零翻译成本、零涉外审核风险。
 */
export const PRESET_STICKERS: readonly PresetSticker[] = [
  {
    id: 's01',
    emoji: '🌆',
    tone: 'warm',
    labels: {
      'zh-CN': '你的城市好美',
      en: 'Your city looks lovely',
      ja: '素敵な街ですね',
      ko: '도시가 정말 예뻐요',
    },
  },
  {
    id: 's02',
    emoji: '✨',
    tone: 'warm',
    labels: {
      'zh-CN': '今天真自律',
      en: 'So disciplined today!',
      ja: '今日もコツコツ素敵！',
      ko: '오늘도 꾸준하시네요!',
    },
  },
  {
    id: 's03',
    emoji: '💨',
    tone: 'playful',
    labels: {
      'zh-CN': '别跑太快！',
      en: "Don't run too fast!",
      ja: '速すぎですよ〜！',
      ko: '너무 빠르세요!',
    },
  },
  {
    id: 's04',
    emoji: '🌿',
    tone: 'warm',
    labels: {
      'zh-CN': '给你加把草',
      en: 'Fresh hay for your pony',
      ja: 'お馬さんに牧草どうぞ',
      ko: '조랑말에게 건초 한 줌!',
    },
  },
  {
    id: 's05',
    emoji: '🏁',
    tone: 'playful',
    labels: {
      'zh-CN': '下周再战',
      en: 'See you next week!',
      ja: '来週も一緒に走ろう',
      ko: '다음 주에 또 겨뤄요',
    },
  },
  {
    id: 's06',
    emoji: '☀️',
    tone: 'warm',
    labels: {
      'zh-CN': '被你的认真生活治愈了',
      en: 'Inspired by your mindful day',
      ja: '丁寧な暮らしに癒やされました',
      ko: '성실한 일상에 힐링돼요',
    },
  },
  {
    id: 's07',
    emoji: '🐎',
    tone: 'playful',
    labels: {
      'zh-CN': '这匹小马穿搭太可爱了',
      en: 'Love your pony outfit!',
      ja: 'お馬のコーデがかわいい！',
      ko: '조랑말 코디가 너무 귀여워요',
    },
  },
  {
    id: 's08',
    emoji: '☕',
    tone: 'warm',
    labels: {
      'zh-CN': '散步配晚霞刚刚好',
      en: 'Sunset walk vibes',
      ja: 'お散歩日和ですね',
      ko: '노을 산책 딱 좋아요',
    },
  },
  {
    id: 's09',
    emoji: '🤝',
    tone: 'warm',
    labels: {
      'zh-CN': '跨城同步一起走',
      en: 'Walking together across miles',
      ja: '遠くても一緒に歩こう',
      ko: '멀리서도 함께 걸어요',
    },
  },
  {
    id: 's10',
    emoji: '🏆',
    tone: 'playful',
    labels: {
      'zh-CN': '稳稳向 35,000 步冲刺',
      en: 'Steady toward 35k steps!',
      ja: '35,000歩ゴールへ一直線！',
      ko: '35,000보 완주 파이팅!',
    },
  },
  {
    id: 's11',
    emoji: '🌸',
    tone: 'warm',
    labels: {
      'zh-CN': '路边的风景好温柔',
      en: 'Such a peaceful view',
      ja: '道ばたの景色が優しいね',
      ko: '길가 풍경이 참 포근해요',
    },
  },
  {
    id: 's12',
    emoji: '🧃',
    tone: 'warm',
    labels: {
      'zh-CN': '记得多喝水多拉伸',
      en: 'Stay hydrated & stretch!',
      ja: '水分補給とストレッチを忘れずに',
      ko: '물 마시고 스트레칭 잊지 마세요',
    },
  },
  {
    id: 's13',
    emoji: '🌙',
    tone: 'warm',
    labels: {
      'zh-CN': '辛苦啦，今晚好好休息',
      en: 'Great effort, rest well tonight',
      ja: '今日もお疲れさまでした',
      ko: '오늘도 수고 많으셨어요',
    },
  },
  {
    id: 's14',
    emoji: '📣',
    tone: 'playful',
    labels: {
      'zh-CN': '为我们战队打气！',
      en: 'Cheering for our squad!',
      ja: 'チームのみんなファイト！',
      ko: '우리 팀 아자아자!',
    },
  },
  {
    id: 's15',
    emoji: '📸',
    tone: 'warm',
    labels: {
      'zh-CN': '这张明信片想收藏',
      en: 'Postcard-worthy moment!',
      ja: 'ポストカードにしたい一枚',
      ko: '엽서로 간직하고 싶어요',
    },
  },
  {
    id: 's16',
    emoji: '🍀',
    tone: 'warm',
    labels: {
      'zh-CN': '祝你明天也元气满满',
      en: 'Wishing you a bright tomorrow',
      ja: '明日もいい一日になりますように',
      ko: '내일도 활기찬 하루 되세요',
    },
  },
] as const;

const STICKER_MAP = new Map<string, PresetSticker>(PRESET_STICKERS.map((s) => [s.id, s]));

export function isValidStickerId(id: string): boolean {
  return STICKER_MAP.has(id);
}

export function getStickerById(id: string): PresetSticker | undefined {
  return STICKER_MAP.get(id);
}

export function renderStickerLabel(id: string, locale: SupportedLocale = 'zh-CN'): string {
  const sticker = STICKER_MAP.get(id);
  if (!sticker) return id;
  return `${sticker.emoji} ${sticker.labels[locale] ?? sticker.labels['zh-CN']}`;
}

export const POSTCARD_CAPTION_TEMPLATES: readonly {
  id: string;
  labels: Record<SupportedLocale, string>;
}[] = [
  {
    id: 'cap_commute',
    labels: {
      'zh-CN': '提前一站下车走回家，把晚风和步数一起收进口袋。',
      en: 'Got off one stop early to walk home with the evening breeze.',
      ja: '一駅手前で降りて、夕風を感じながらお散歩帰宅。',
      ko: '한 정거장 먼저 내려 산들바람 맞으며 걸어왔어요.',
    },
  },
  {
    id: 'cap_mom_errand',
    labels: {
      'zh-CN': '送完娃顺便逛菜场买新鲜蔬果，平凡日常也是认真生活。',
      en: 'School drop-off & fresh market stroll — ordinary days count too.',
      ja: 'お迎えついでに市場へ。何気ない日常も大切な一歩。',
      ko: '아이 등원 후 장보기 산책, 평범한 일상도 소중한 걸음이에요.',
    },
  },
  {
    id: 'cap_coffee',
    labels: {
      'zh-CN': '午后阳光很好，端杯无糖美式沿林荫道慢走 30 分钟。',
      en: 'Warm afternoon sun and a 30-min iced coffee walk under the trees.',
      ja: '午後の木漏れ日の中、コーヒー片手に30分ウォーキング。',
      ko: '따스한 오후 햇살 아래 커피 한 잔 들고 30분 산책했어요.',
    },
  },
  {
    id: 'cap_park',
    labels: {
      'zh-CN': '不追配速不攀比，在公园绿道陪自己和小马安安静静走一圈。',
      en: 'No pace pressure — just a quiet greenway loop with my pony.',
      ja: 'タイムは気にせず、緑道で自分のペースを大切に。',
      ko: '속도 경쟁 없이 공원 산책로를 조용히 한 바퀴 돌았어요.',
    },
  },
];

export function renderCaptionTemplate(id: string, locale: SupportedLocale = 'zh-CN'): string {
  const found = POSTCARD_CAPTION_TEMPLATES.find((t) => t.id === id);
  if (!found) return POSTCARD_CAPTION_TEMPLATES[0]!.labels[locale];
  return found.labels[locale] ?? found.labels['zh-CN'];
}
