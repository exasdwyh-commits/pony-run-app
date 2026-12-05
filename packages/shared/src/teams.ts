import type { RegionCode } from './types.js';

export interface TeamDefinition {
  team_code: string;
  team_name: string;
  city_name: string;
  region_code: RegionCode;
  flag_code: string;
  badge_color: string;
}

/**
 * Phase 1 省市战队 + 海外华人特邀赛区（严格使用合规标准旗帜/城市徽记）
 */
export const TEAM_CATALOG: readonly TeamDefinition[] = [
  {
    team_code: 'CN-SH',
    team_name: '上海梧桐战队',
    city_name: 'Shanghai',
    region_code: 'CN',
    flag_code: '🇨🇳',
    badge_color: '#E06D44',
  },
  {
    team_code: 'CN-CD',
    team_name: '成都锦官战队',
    city_name: 'Chengdu',
    region_code: 'CN',
    flag_code: '🇨🇳',
    badge_color: '#4C8B5C',
  },
  {
    team_code: 'CN-BJ',
    team_name: '北京胡同战队',
    city_name: 'Beijing',
    region_code: 'CN',
    flag_code: '🇨🇳',
    badge_color: '#C9933B',
  },
  {
    team_code: 'CN-HZ',
    team_name: '杭州西湖战队',
    city_name: 'Hangzhou',
    region_code: 'CN',
    flag_code: '🇨🇳',
    badge_color: '#3B7A8C',
  },
  {
    team_code: 'CN-GZ',
    team_name: '广州早茶战队',
    city_name: 'Guangzhou',
    region_code: 'CN',
    flag_code: '🇨🇳',
    badge_color: '#D4804D',
  },
  {
    team_code: 'GL-TYO',
    team_name: '东京樱花特邀队',
    city_name: 'Tokyo',
    region_code: 'GLOBAL',
    flag_code: '🇯🇵',
    badge_color: '#D87A90',
  },
  {
    team_code: 'GL-YVR',
    team_name: '温哥华枫叶特邀队',
    city_name: 'Vancouver',
    region_code: 'GLOBAL',
    flag_code: '🇨🇦',
    badge_color: '#C75B4B',
  },
  {
    team_code: 'GL-LDN',
    team_name: '伦敦泰晤士特邀队',
    city_name: 'London',
    region_code: 'GLOBAL',
    flag_code: '🇬🇧',
    badge_color: '#5C6F94',
  },
  {
    team_code: 'GL-SYD',
    team_name: '悉尼港湾特邀队',
    city_name: 'Sydney',
    region_code: 'GLOBAL',
    flag_code: '🇦🇺',
    badge_color: '#4E8E9E',
  },
] as const;

export function getTeamDefinition(teamCode: string): TeamDefinition {
  return TEAM_CATALOG.find((t) => t.team_code === teamCode) ?? TEAM_CATALOG[0]!;
}
