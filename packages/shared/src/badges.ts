import type { ExchangeItem } from './types.js';

export interface ThemeBadge {
  badge_id: string;
  title: string;
  subtitle: string;
  theme_city: string;
  goal_steps: number;
  reward_points: number;
  gradient: [string, string];
  icon: string;
  physical_medal_price_rmb: number;
  physical_medal_name: string;
}

/**
 * Keep 式低门槛月度/城市主题挑战与动态徽章图鉴
 */
export const THEME_BADGES: readonly ThemeBadge[] = [
  {
    badge_id: 'badge_first_35k',
    title: '认真生活 · 初跑者',
    subtitle: '完成任意一周 35,000 步周赛结算',
    theme_city: 'Global',
    goal_steps: 35_000,
    reward_points: 200,
    gradient: ['#E06D44', '#F2A365'],
    icon: '🏅',
    physical_medal_price_rmb: 39,
    physical_medal_name: '「小马快跑」浮雕珐琅纪念章',
  },
  {
    badge_id: 'badge_sycamore_12k',
    title: '梧桐树影漫游记',
    subtitle: '单日达到 8,000 步晚风收菜节点',
    theme_city: 'Shanghai',
    goal_steps: 8_000,
    reward_points: 150,
    gradient: ['#4C8B5C', '#8DC48B'],
    icon: '🌿',
    physical_medal_price_rmb: 49,
    physical_medal_name: '上海梧桐鎏金流沙金属奖牌',
  },
  {
    badge_id: 'badge_sakura_spring',
    title: '春日河堤樱吹雪',
    subtitle: '完成跨城/全球广场互送草料与打卡',
    theme_city: 'Tokyo',
    goal_steps: 20_000,
    reward_points: 180,
    gradient: ['#D87A90', '#F5B8C6'],
    icon: '🌸',
    physical_medal_price_rmb: 59,
    physical_medal_name: '樱花双面镂空旋转纪念章',
  },
  {
    badge_id: 'badge_panda_tea',
    title: '锦官慢行茶馆周',
    subtitle: '连续 7 天保持不断签或合理使用休养日',
    theme_city: 'Chengdu',
    goal_steps: 35_000,
    reward_points: 220,
    gradient: ['#C9933B', '#ECC973'],
    icon: '🍵',
    physical_medal_price_rmb: 69,
    physical_medal_name: '非遗竹编元素限定金属大章',
  },
] as const;

/**
 * 三层积分兑换体系（严格遵循 PRD 1.3 & 2）：
 * 1. 虚拟层：皮肤、马厩装饰、额外休养冻结卡
 * 2. 低价实物层：2,000–3,000 积分 + 自付 6–9.9 元邮费跳转微信小程序商城兑换 5–7 天健康食品试吃小样；10,000 积分以上实用低价实物
 * 3. 高价实物层：连续活跃攒兑非卖品限定小马盲盒
 * 红线：明确不开放正装免费兑换！
 */
export const EXCHANGE_CATALOG: readonly ExchangeItem[] = [
  {
    id: 'ex_rest_card',
    tier: 'virtual',
    title: '额外「小马休养冻结卡」×1',
    subtitle: '遇暴雨或加班步数不足时，额外保护一次连胜不断签',
    cost_points: 400,
    requires_mall_jump: false,
    badge_tag: '虚拟层 · 护肝',
    extra_rest_days: 1,
  },
  {
    id: 'ex_skin_starry',
    tier: 'virtual',
    title: '「星空露营」马厩换装套装',
    subtitle: '纯外观 5 槽位套装与露营星空背景，零竞技属性加成',
    cost_points: 400,
    requires_mall_jump: false,
    badge_tag: '虚拟层 · 装扮',
    skin_id: 'set_09_starry_camp',
  },
  {
    id: 'ex_skin_laurel',
    tier: 'virtual',
    title: '「桂冠庆典」完赛礼装套装',
    subtitle: '周赛完赛荣誉外观套装（含橄榄花环配饰）',
    cost_points: 600,
    requires_mall_jump: false,
    badge_tag: '虚拟层 · 荣耀',
    skin_id: 'set_10_laurel_gala',
  },
  {
    id: 'ex_sample_akk',
    tier: 'low_physical',
    title: '轻态 AKK 益生菌 7 日试吃小样',
    subtitle: '2,500 积分 + 自付 ¥6.9 邮费（防羊毛阀），跳独立微信小程序商城核销，附博主专属复购满减包裹卡',
    cost_points: 2_500,
    postage_rmb: 6.9,
    requires_mall_jump: true,
    badge_tag: '低价实物 · 试吃钩子',
  },
  {
    id: 'ex_sample_herb_tea',
    tier: 'low_physical',
    title: '轻养生元气草本冻干 5 日试用装',
    subtitle: '2,200 积分 + 自付 ¥9.9 邮费，跳独立微信小程序商城领取并绑定团长专属复购券',
    cost_points: 2_200,
    postage_rmb: 9.9,
    requires_mall_jump: true,
    badge_tag: '低价实物 · 试吃钩子',
  },
  {
    id: 'ex_socks_pack',
    tier: 'low_physical',
    title: '「小马快跑」莫代尔透气运动袜（2 双）',
    subtitle: '10,500 积分纯兑实用轻运动好物（不含正装健康食品）',
    cost_points: 10_500,
    postage_rmb: 0,
    requires_mall_jump: true,
    badge_tag: '10,000+ 积分 · 实用实物',
  },
  {
    id: 'ex_blindbox_pony',
    tier: 'high_physical',
    title: '非卖品「四季小马」限定植绒盲盒',
    subtitle: '连续 2–3 个月活跃攒兑长线藏品，全渠道仅换不卖',
    cost_points: 18_000,
    postage_rmb: 0,
    requires_mall_jump: true,
    badge_tag: '高价实物 · 长线限定',
  },
] as const;

export function findExchangeItem(id: string): ExchangeItem | undefined {
  return EXCHANGE_CATALOG.find((i) => i.id === id);
}
