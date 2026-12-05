export const DAILY_EFFECTIVE_STEP_CAP = 12_000;
export const EXCESS_STEPS_PER_COIN = 200;
export const WEEKLY_RACE_GOAL_STEPS = 35_000;
export const WEEKLY_RACE_REWARD_POINTS = 2_500;
export const WEEKLY_FREE_REST_DAYS = 1;
export const RACE_REPLAY_DURATION_SEC = 24;

export interface HarvestBoxNode {
  bit: number;
  key: 'morning' | 'noon' | 'evening';
  steps: number;
  label: string;
  windowLabel: string;
  coins: number;
  hay: number;
}

export const HARVEST_BOX_NODES: readonly HarvestBoxNode[] = [
  {
    bit: 1,
    key: 'morning',
    steps: 2_000,
    label: '晨间牧草箱',
    windowLabel: '早安打卡 · 2,000步',
    coins: 40,
    hay: 1,
  },
  {
    bit: 2,
    key: 'noon',
    steps: 5_000,
    label: '午后青草箱',
    windowLabel: '午后散步 · 5,000步',
    coins: 60,
    hay: 2,
  },
  {
    bit: 4,
    key: 'evening',
    steps: 8_000,
    label: '晚风丰收箱',
    windowLabel: '傍晚收菜 · 8,000步',
    coins: 100,
    hay: 3,
  },
] as const;

export const KOC_DEFAULTS = {
  sampleSubsidyRmb: 6,
  defaultCommissionRate: 0.35,
  tierRebates: [
    { minMonthlyGmvRmb: 5_000, bonusRate: 0.03, label: '星耀团长满5千加赠3%' },
    { minMonthlyGmvRmb: 20_000, bonusRate: 0.06, label: '领衔马主满2万加赠6%' },
  ],
} as const;

export const FULLSIZE_FREE_REDEEM_ALLOWED = false as const;

export const ANNUAL_OUTBOUND_ALERT_DEFAULT = 80_000;
export const ANNUAL_OUTBOUND_HARD_LIMIT_DEFAULT = 100_000;

export const DAILY_EMOTION_BUBBLES: readonly { minSteps: number; text: string }[] = [
  { minSteps: 12_000, text: '今日 12,000 步有效封顶已达成，多走的部分变成风尚币啦，早点休息吧' },
  { minSteps: 8_000, text: '晚风柔柔的，今天走了超 8,000 步，小马的草料仓满满当当' },
  { minSteps: 5_000, text: '已经走了 {steps} 步，相当于给忙碌的自己放了一场小风，相当于少喝 1 杯奶茶' },
  { minSteps: 2_000, text: '买菜带娃也是认真的运动！晨间草料箱已经准备好了' },
  { minSteps: 0, text: '新的一天从舒展肩颈开始，穿好软底鞋出门走几步吧' },
];

export function calculateEffectiveSteps(rawSteps: number): {
  rawSteps: number;
  effectiveSteps: number;
  excessSteps: number;
  excessFashionCoins: number;
} {
  const safeRaw = Math.max(0, Math.floor(rawSteps));
  const effectiveSteps = Math.min(safeRaw, DAILY_EFFECTIVE_STEP_CAP);
  const excessSteps = Math.max(0, safeRaw - DAILY_EFFECTIVE_STEP_CAP);
  const excessFashionCoins = Math.floor(excessSteps / EXCESS_STEPS_PER_COIN);
  return {
    rawSteps: safeRaw,
    effectiveSteps,
    excessSteps,
    excessFashionCoins,
  };
}

export function pickEmotionBubble(steps: number): string {
  const safe = Math.max(0, Math.floor(steps));
  for (const item of DAILY_EMOTION_BUBBLES) {
    if (safe >= item.minSteps) {
      return item.text.replace('{steps}', safe.toLocaleString('en-US'));
    }
  }
  return DAILY_EMOTION_BUBBLES[DAILY_EMOTION_BUBBLES.length - 1]!.text;
}
