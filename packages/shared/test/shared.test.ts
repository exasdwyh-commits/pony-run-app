import { describe, expect, it } from 'vitest';
import {
  DAILY_EFFECTIVE_STEP_CAP,
  EXCHANGE_CATALOG,
  FULLSIZE_FREE_REDEEM_ALLOWED,
  GENTLE_REMINDER_TEMPLATES,
  HARVEST_BOX_NODES,
  PONY_SKIN_SETS,
  PRESET_STICKERS,
  assertAntiBullyingText,
  calculateEffectiveSteps,
  isAntiBullyingCompliant,
  isValidStickerId,
  renderStickerLabel,
} from '../src/index.js';

describe('@pony-run/shared PRD v3.0 invariants', () => {
  it('caps daily effective steps at 12,000 and converts excess into fashion coins', () => {
    const under = calculateEffectiveSteps(6500);
    expect(under.effectiveSteps).toBe(6500);
    expect(under.excessSteps).toBe(0);
    expect(under.excessFashionCoins).toBe(0);

    const over = calculateEffectiveSteps(16500);
    expect(over.effectiveSteps).toBe(DAILY_EFFECTIVE_STEP_CAP);
    expect(over.excessSteps).toBe(4500);
    expect(over.excessFashionCoins).toBe(22);
  });

  it('defines 3 harvest box nodes (2k, 5k, 8k)', () => {
    expect(HARVEST_BOX_NODES.map((n) => n.steps)).toEqual([2000, 5000, 8000]);
  });

  it('provides exactly 16 preset stickers with 4 locales each', () => {
    expect(PRESET_STICKERS).toHaveLength(16);
    expect(isValidStickerId('s05')).toBe(true);
    expect(isValidStickerId('free_text_hack')).toBe(false);
    expect(renderStickerLabel('s01', 'en')).toContain('Your city looks lovely');
    expect(renderStickerLabel('s04', 'ja')).toContain('牧草');
    expect(renderStickerLabel('s02', 'ko')).toContain('오늘도');
  });

  it('ships 10 zero-attribute outfits for the unified pony base', () => {
    expect(PONY_SKIN_SETS).toHaveLength(10);
    for (const set of PONY_SKIN_SETS) {
      expect('speed' in set).toBe(false);
      expect('stamina_bonus' in set).toBe(false);
      expect('rarity' in set).toBe(false);
    }
  });

  it('forbids free full-size redemption and enforces anti-bullying text rules', () => {
    expect(FULLSIZE_FREE_REDEEM_ALLOWED).toBe(false);
    expect(EXCHANGE_CATALOG.every((item) => !item.is_fullsize_free)).toBe(true);

    for (const tpl of GENTLE_REMINDER_TEMPLATES) {
      expect(isAntiBullyingCompliant(tpl.text)).toBe(true);
      expect(() => assertAntiBullyingText(tpl.text)).not.toThrow();
    }
    expect(isAntiBullyingCompliant('今天掉秤两斤')).toBe(false);
    expect(() => assertAntiBullyingText('别拖后腿了')).toThrow();
  });
});
