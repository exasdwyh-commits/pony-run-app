/**
 * 反焦虑与反霸凌文字守卫：
 * PRD 1.3 要求严禁在任何互动/调侃话术中出现体重、身材焦虑或羞辱落后成员的表达。
 */
export const GENTLE_REMINDER_TEMPLATES: readonly { id: string; text: string }[] = [
  {
    id: 'nudge_thursday_tea',
    text: '周四晚安提示：下班顺路绕公园走 15 分钟，周末就能稳稳凑齐 35,000 步领小马奖励啦',
  },
  {
    id: 'nudge_rainy_hug',
    text: '这周忙碌或遇雨天的话，记得用免费「小马休养日」保护连胜，我们慢慢走不着急',
  },
  {
    id: 'nudge_errand_cheer',
    text: '买菜、接娃、倒垃圾的每一步都算数！再攒一小段就能和小马一起冲终点线啦',
  },
  {
    id: 'nudge_squad_warm',
    text: '搭子都在各自的节奏里认真生活，缺口一步步补上就好，周末回放赛道见！',
  },
] as const;

const FORBIDDEN_ANXIETY_TERMS = [
  '胖',
  '肥',
  '体重',
  '掉秤',
  '斤',
  '公斤',
  'kg',
  'bmI',
  'bmi',
  '羞耻',
  '拖后腿',
  '懒猪',
  '废物',
  'loser',
  'fat',
  'weight',
  'ugly',
  'shame',
];

export function isAntiBullyingCompliant(text: string): boolean {
  const normalized = text.trim().toLowerCase();
  if (!normalized) return false;
  return !FORBIDDEN_ANXIETY_TERMS.some((term) => normalized.includes(term.toLowerCase()));
}

export function assertAntiBullyingText(text: string): void {
  if (!isAntiBullyingCompliant(text)) {
    throw new Error('文案触发反焦虑与反霸凌规范：严禁包含体重、身材焦虑或羞辱表达');
  }
}
