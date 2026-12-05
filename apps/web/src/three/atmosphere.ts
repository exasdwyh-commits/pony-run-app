export interface RanchAtmosphere {
  skyHex: string;
  fogHex: string;
  sunColorHex: string;
  sunIntensity: number;
  hemiSkyHex: string;
  hemiGroundHex: string;
  hemiIntensity: number;
  lanternIntensity: number;
  waterShallowHex: string;
  waterDeepHex: string;
}

const DEFAULT_ATMOSPHERE: RanchAtmosphere = {
  skyHex: '#F9EEDB',
  fogHex: '#F9EEDB',
  sunColorHex: '#FFE4C2',
  sunIntensity: 2.5,
  hemiSkyHex: '#C7E2FA',
  hemiGroundHex: '#8E7458',
  hemiIntensity: 1.05,
  lanternIntensity: 1.4,
  waterShallowHex: '#8DD1CB',
  waterDeepHex: '#317685',
};

const ATMOSPHERE_MAP: Record<string, RanchAtmosphere> = {
  bg_morning_meadow: DEFAULT_ATMOSPHERE,
  bg_sycamore_lane: {
    ...DEFAULT_ATMOSPHERE,
    skyHex: '#F6E2C6',
    fogHex: '#F6E2C6',
    sunColorHex: '#FFD5A1',
    sunIntensity: 2.6,
  },
  bg_sakura_riverside: {
    ...DEFAULT_ATMOSPHERE,
    skyHex: '#FCE8EE',
    fogHex: '#FCE8EE',
    sunColorHex: '#FFE8EE',
    hemiSkyHex: '#DFEEFA',
    waterShallowHex: '#A7D8DB',
  },
  bg_bamboo_park: {
    ...DEFAULT_ATMOSPHERE,
    skyHex: '#E6F2E5',
    fogHex: '#E6F2E5',
    hemiSkyHex: '#D1EBDE',
  },
  bg_sunset_pier: {
    ...DEFAULT_ATMOSPHERE,
    skyHex: '#F2C097',
    fogHex: '#F2C097',
    sunColorHex: '#FFB56B',
    sunIntensity: 2.8,
    hemiSkyHex: '#A7BFD8',
    lanternIntensity: 2.8,
    waterShallowHex: '#92B7BE',
    waterDeepHex: '#2B5970',
  },
  bg_coastal_boardwalk: {
    ...DEFAULT_ATMOSPHERE,
    skyHex: '#DAECF7',
    fogHex: '#DAECF7',
    sunColorHex: '#FFF0D8',
    hemiSkyHex: '#BEE0FA',
    waterShallowHex: '#8AD2DC',
    waterDeepHex: '#256B8A',
  },
  bg_lavender_valley: {
    ...DEFAULT_ATMOSPHERE,
    skyHex: '#EAE2F5',
    fogHex: '#EAE2F5',
    sunColorHex: '#FFE5D8',
    hemiSkyHex: '#CFC8EB',
    lanternIntensity: 2.2,
  },
  bg_orchard_trail: {
    ...DEFAULT_ATMOSPHERE,
    skyHex: '#FFE8D8',
    fogHex: '#FFE8D8',
  },
  bg_starry_camp: {
    skyHex: '#233248',
    fogHex: '#233248',
    sunColorHex: '#9EBCE6',
    sunIntensity: 1.15,
    hemiSkyHex: '#3A537A',
    hemiGroundHex: '#2D3A33',
    hemiIntensity: 0.9,
    // 星空冷月光 vs 马棚暖橙小提灯高饱和双色温对撞
    lanternIntensity: 5.5,
    waterShallowHex: '#4E7D94',
    waterDeepHex: '#183247',
  },
  bg_golden_track: {
    ...DEFAULT_ATMOSPHERE,
    skyHex: '#FAEBCA',
    fogHex: '#FAEBCA',
    sunColorHex: '#FFE09E',
    sunIntensity: 2.9,
    lanternIntensity: 2.0,
  },
};

export function resolveAtmosphere(backgroundId: string): RanchAtmosphere {
  return ATMOSPHERE_MAP[backgroundId] ?? DEFAULT_ATMOSPHERE;
}
