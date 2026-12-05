import type { EquippedSkin, SkinSlot } from './types.js';

export interface SkinVisualSpec {
  id: string;
  label: string;
  color: string;
  accentColor: string;
  pattern?: string;
}

export interface SkinOutfitSet {
  set_id: string;
  name: string;
  subtitle: string;
  unlock_type: 'free' | 'fashion_coins' | 'points';
  unlock_cost: number;
  slots: EquippedSkin;
  palette: {
    coat: string;
    coatShade: string;
    mane: string;
    maneHighlight: string;
    saddle: string;
    saddleTrim: string;
    accessory: string;
    backgroundSkyTop: string;
    backgroundSkyBottom: string;
    backgroundMeadow: string;
  };
}

/**
 * 全员统一原创底马的 10 套基础模块化换装（v1.0）：
 * 严格无品种、无稀有度、无任何竞技成长属性，纯视觉表达。
 */
export const PONY_SKIN_SETS: readonly SkinOutfitSet[] = [
  {
    set_id: 'set_01_morning_oat',
    name: '晨露奶杏',
    subtitle: '初始牧场默认穿搭 · 清晨暖阳',
    unlock_type: 'free',
    unlock_cost: 0,
    slots: {
      coat: 'coat_oat',
      mane: 'mane_chestnut',
      saddle: 'saddle_terracotta',
      accessory: 'acc_daisy',
      background: 'bg_morning_meadow',
    },
    palette: {
      coat: '#F3DFC8',
      coatShade: '#DFC09F',
      mane: '#8C583A',
      maneHighlight: '#A97150',
      saddle: '#E06D44',
      saddleTrim: '#FAF6EE',
      accessory: '#F5C451',
      backgroundSkyTop: '#FCECD9',
      backgroundSkyBottom: '#FAF6EE',
      backgroundMeadow: '#7FB382',
    },
  },
  {
    set_id: 'set_02_sycamore_autumn',
    name: '梧桐秋栗',
    subtitle: '上海梧桐街道的温柔午后',
    unlock_type: 'free',
    unlock_cost: 0,
    slots: {
      coat: 'coat_chestnut',
      mane: 'mane_espresso',
      saddle: 'saddle_sage',
      accessory: 'acc_scarf_plaid',
      background: 'bg_sycamore_lane',
    },
    palette: {
      coat: '#C98A5B',
      coatShade: '#A86B40',
      mane: '#4E3529',
      maneHighlight: '#6E4C3C',
      saddle: '#4C8B5C',
      saddleTrim: '#E8D5A7',
      accessory: '#D4623F',
      backgroundSkyTop: '#F8E3C8',
      backgroundSkyBottom: '#F5EEDB',
      backgroundMeadow: '#98A869',
    },
  },
  {
    set_id: 'set_03_sakura_cloud',
    name: '樱花云粉',
    subtitle: '春风吹过河堤的柔粉漫步',
    unlock_type: 'fashion_coins',
    unlock_cost: 120,
    slots: {
      coat: 'coat_cream_blush',
      mane: 'mane_sakura',
      saddle: 'saddle_rose',
      accessory: 'acc_petal_crown',
      background: 'bg_sakura_riverside',
    },
    palette: {
      coat: '#FFF2EE',
      coatShade: '#F2D7D0',
      mane: '#E38FA3',
      maneHighlight: '#F4B6C4',
      saddle: '#D46A84',
      saddleTrim: '#FFF8F6',
      accessory: '#F7A8B8',
      backgroundSkyTop: '#FCE4EC',
      backgroundSkyBottom: '#FFF8F4',
      backgroundMeadow: '#89B886',
    },
  },
  {
    set_id: 'set_04_matcha_breeze',
    name: '抹茶清风',
    subtitle: '无糖冷萃与树荫步道的清爽感',
    unlock_type: 'fashion_coins',
    unlock_cost: 160,
    slots: {
      coat: 'coat_ivory',
      mane: 'mane_matcha',
      saddle: 'saddle_linen',
      accessory: 'acc_straw_hat',
      background: 'bg_bamboo_park',
    },
    palette: {
      coat: '#FAF5E8',
      coatShade: '#E6DEC8',
      mane: '#55875A',
      maneHighlight: '#77AA7B',
      saddle: '#C7A97B',
      saddleTrim: '#FAF6EE',
      accessory: '#DFC07F',
      backgroundSkyTop: '#E5F2E4',
      backgroundSkyBottom: '#F7FAF2',
      backgroundMeadow: '#5D9B6B',
    },
  },
  {
    set_id: 'set_05_sunset_caramel',
    name: '晚霞焦糖',
    subtitle: '江边日落余晖下的散步节奏',
    unlock_type: 'fashion_coins',
    unlock_cost: 180,
    slots: {
      coat: 'coat_caramel',
      mane: 'mane_amber',
      saddle: 'saddle_plum',
      accessory: 'acc_sunglasses',
      background: 'bg_sunset_pier',
    },
    palette: {
      coat: '#DCA26B',
      coatShade: '#BD7E46',
      mane: '#7C3E26',
      maneHighlight: '#B05D38',
      saddle: '#7A4F6D',
      saddleTrim: '#F6C270',
      accessory: '#3B2F2F',
      backgroundSkyTop: '#F7B787',
      backgroundSkyBottom: '#FCE7C8',
      backgroundMeadow: '#798E66',
    },
  },
  {
    set_id: 'set_06_blueberry_salt',
    name: '蓝莓海盐',
    subtitle: '海风吹拂木栈道的松弛午间',
    unlock_type: 'fashion_coins',
    unlock_cost: 220,
    slots: {
      coat: 'coat_mist_blue',
      mane: 'mane_navy',
      saddle: 'saddle_cream',
      accessory: 'acc_sailor_kerchief',
      background: 'bg_coastal_boardwalk',
    },
    palette: {
      coat: '#E3ECF2',
      coatShade: '#C4D4E0',
      mane: '#3E5B7D',
      maneHighlight: '#5F82A8',
      saddle: '#4E82A6',
      saddleTrim: '#FFFFFF',
      accessory: '#E06D44',
      backgroundSkyTop: '#D6ECFA',
      backgroundSkyBottom: '#F5FAFD',
      backgroundMeadow: '#6FA394',
    },
  },
  {
    set_id: 'set_07_lavender_field',
    name: '薰衣草田',
    subtitle: '远方山谷的静谧紫调暮色',
    unlock_type: 'fashion_coins',
    unlock_cost: 240,
    slots: {
      coat: 'coat_pearl_lilac',
      mane: 'mane_lavender',
      saddle: 'saddle_violet',
      accessory: 'acc_bell_ribbon',
      background: 'bg_lavender_valley',
    },
    palette: {
      coat: '#F2ECF7',
      coatShade: '#DBD0E8',
      mane: '#7E65A3',
      maneHighlight: '#A38BC4',
      saddle: '#69518E',
      saddleTrim: '#F4DFB6',
      accessory: '#E3B76B',
      backgroundSkyTop: '#E8DFF5',
      backgroundSkyBottom: '#FAF5FF',
      backgroundMeadow: '#749B7E',
    },
  },
  {
    set_id: 'set_08_honey_peach',
    name: '暖阳蜜桃',
    subtitle: '带着元气果香开启早间 2,000 步',
    unlock_type: 'fashion_coins',
    unlock_cost: 260,
    slots: {
      coat: 'coat_peach',
      mane: 'mane_apricot',
      saddle: 'saddle_coral',
      accessory: 'acc_clover_pin',
      background: 'bg_orchard_trail',
    },
    palette: {
      coat: '#FAD8C5',
      coatShade: '#E8B69B',
      mane: '#D97B59',
      maneHighlight: '#F09D7C',
      saddle: '#E06D44',
      saddleTrim: '#FFF3E4',
      accessory: '#539B62',
      backgroundSkyTop: '#FFE5D4',
      backgroundSkyBottom: '#FFF8F0',
      backgroundMeadow: '#80AF75',
    },
  },
  {
    set_id: 'set_09_starry_camp',
    name: '星空露营',
    subtitle: '夜晚收完 8,000 步后的露营小灯',
    unlock_type: 'points',
    unlock_cost: 400,
    slots: {
      coat: 'coat_slate_cream',
      mane: 'mane_midnight',
      saddle: 'saddle_mustard',
      accessory: 'acc_lantern_tag',
      background: 'bg_starry_camp',
    },
    palette: {
      coat: '#EAE6DF',
      coatShade: '#CBC4B8',
      mane: '#2B3A55',
      maneHighlight: '#4C628A',
      saddle: '#C9933B',
      saddleTrim: '#FAF6EE',
      accessory: '#F9D66D',
      backgroundSkyTop: '#24354E',
      backgroundSkyBottom: '#4A5F7D',
      backgroundMeadow: '#3E6552',
    },
  },
  {
    set_id: 'set_10_laurel_gala',
    name: '桂冠庆典',
    subtitle: '周赛满 35,000 步完赛限定礼装',
    unlock_type: 'points',
    unlock_cost: 600,
    slots: {
      coat: 'coat_champagne',
      mane: 'mane_honey_gold',
      saddle: 'saddle_crimson_gold',
      accessory: 'acc_laurel_wreath',
      background: 'bg_golden_track',
    },
    palette: {
      coat: '#FAF0DC',
      coatShade: '#E3CFA9',
      mane: '#C9933B',
      maneHighlight: '#ECC36E',
      saddle: '#BA4B37',
      saddleTrim: '#F3CA6B',
      accessory: '#54965F',
      backgroundSkyTop: '#F9E6B8',
      backgroundSkyBottom: '#FFFDF4',
      backgroundMeadow: '#72A66E',
    },
  },
] as const;

export const DEFAULT_EQUIPPED_SKIN: EquippedSkin = PONY_SKIN_SETS[0]!.slots;

export const SKIN_SLOT_LABELS: Record<SkinSlot, string> = {
  coat: '毛色',
  mane: '鬃毛',
  saddle: '马鞍',
  accessory: '配饰',
  background: '马厩背景',
};

export function findSkinSetById(setId: string): SkinOutfitSet | undefined {
  return PONY_SKIN_SETS.find((s) => s.set_id === setId);
}

/**
 * 根据当前5槽位拼接渲染所需色板（支持整套或混搭）
 */
export function resolveEquippedPalette(skin: EquippedSkin) {
  const bySlot = <K extends SkinSlot>(slot: K, fallback: SkinOutfitSet) =>
    PONY_SKIN_SETS.find((s) => s.slots[slot] === skin[slot]) ?? fallback;

  const base = PONY_SKIN_SETS[0]!;
  const coatSet = bySlot('coat', base);
  const maneSet = bySlot('mane', base);
  const saddleSet = bySlot('saddle', base);
  const accSet = bySlot('accessory', base);
  const bgSet = bySlot('background', base);

  return {
    coat: coatSet.palette.coat,
    coatShade: coatSet.palette.coatShade,
    mane: maneSet.palette.mane,
    maneHighlight: maneSet.palette.maneHighlight,
    saddle: saddleSet.palette.saddle,
    saddleTrim: saddleSet.palette.saddleTrim,
    accessory: accSet.palette.accessory,
    accessoryId: skin.accessory,
    backgroundId: skin.background,
    backgroundSkyTop: bgSet.palette.backgroundSkyTop,
    backgroundSkyBottom: bgSet.palette.backgroundSkyBottom,
    backgroundMeadow: bgSet.palette.backgroundMeadow,
  };
}
