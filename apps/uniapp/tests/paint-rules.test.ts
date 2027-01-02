import { describe, expect, it } from 'vitest';
import { DEFAULT_PAINT, PAINT_COLORS, PAINT_PRESETS } from '../src/lib/catalog';
import type { PaintConfig } from '../src/lib/types';
import {
  ALL_PAINT_PRESETS,
  CRACKLE_PAINT_PRESET,
  HEX_INVALID_MESSAGE,
  PAINT_FINISH_LABELS,
  PAINT_MATERIAL_LABELS,
  PAINT_SLIDER_CONFIG,
  PAINT_SLIDER_LIST,
  PAINT_ZONE_LABELS,
  SPLIT_MODE_LABELS,
  buildSliderPatch,
  clampSliderValue,
  findActivePresetId,
  formatSliderOutput,
  isSliderDisabled,
  normalizeHex,
  paintColorsText,
  paintSpecText,
  presetMatches,
  resolveBuildName
} from '../src/components/paint-rules';

const base: PaintConfig = { ...DEFAULT_PAINT };

describe('F-PAINT-004 normalizeHex', () => {
  it('accepts #RRGGBB and RRGGBB, normalizes to uppercase', () => {
    expect(normalizeHex('#E0342B')).toBe('#E0342B');
    expect(normalizeHex('E0342B')).toBe('#E0342B');
    expect(normalizeHex('#e0342b')).toBe('#E0342B');
    expect(normalizeHex('  e0342b  ')).toBe('#E0342B');
    expect(normalizeHex('#E0342b')).toBe('#E0342B');
  });

  it('accepts boundary hex digits', () => {
    expect(normalizeHex('#000000')).toBe('#000000');
    expect(normalizeHex('ffffff')).toBe('#FFFFFF');
    expect(normalizeHex('#abcdef')).toBe('#ABCDEF');
  });

  it('rejects empty, short, long and non-hex input', () => {
    const invalid = [
      '',
      '   ',
      '#',
      '#123',
      '123',
      '#12345',
      '12345',
      '#1234567',
      '1234567',
      '#GGGGGG',
      'GGGGGG',
      '##123456',
      '#12345Z',
      '#12 456',
      'red',
      '#ff0000ff',
      '#-12345'
    ];
    for (const raw of invalid) {
      expect(normalizeHex(raw), raw).toBeNull();
    }
  });

  it('all 24 catalog colors round-trip', () => {
    expect(PAINT_COLORS).toHaveLength(24);
    for (const color of PAINT_COLORS) {
      expect(normalizeHex(color.hex)).toBe(color.hex.toUpperCase());
      expect(normalizeHex(color.hex.replace('#', ''))).toBe(color.hex.toUpperCase());
    }
  });

  it('invalid message matches spec', () => {
    expect(HEX_INVALID_MESSAGE).toBe('请输入 6 位 HEX 色值');
  });
});

describe('F-PAINT-002 preset matching', () => {
  it('7 presets: 6 catalog + crackle', () => {
    expect(PAINT_PRESETS).toHaveLength(6);
    expect(ALL_PAINT_PRESETS).toHaveLength(7);
    expect(ALL_PAINT_PRESETS[6]).toBe(CRACKLE_PAINT_PRESET);
    expect(CRACKLE_PAINT_PRESET.paint.material).toBe('crackle');
  });

  it('matches on primary/secondary/accent/finish/material only (ignores logo/split/sliders)', () => {
    const preset = PAINT_PRESETS[0];
    const tweaked: PaintConfig = {
      ...preset.paint,
      logo: '#000000',
      splitMode: preset.paint.splitMode === 'triple' ? 'single' : 'triple',
      gradient: 12,
      split1: 44,
      split2: 77,
      angle1: 21,
      angle2: 155
    };
    expect(presetMatches(tweaked, preset)).toBe(true);
    expect(findActivePresetId(tweaked, ALL_PAINT_PRESETS)).toBe(preset.id);
  });

  it('breaks match when any of the five fields differs', () => {
    const preset = ALL_PAINT_PRESETS[2];
    const diffs: Array<Partial<PaintConfig>> = [
      { primary: '#010203' },
      { secondary: '#010203' },
      { accent: '#010203' },
      { finish: preset.paint.finish === 'matte' ? 'gloss' : 'matte' },
      { material: preset.paint.material === 'solid' ? 'crackle' : 'solid' }
    ];
    for (const diff of diffs) {
      const changed: PaintConfig = { ...preset.paint, ...diff };
      expect(presetMatches(changed, preset), JSON.stringify(diff)).toBe(false);
    }
  });

  it('DEFAULT_PAINT matches a catalog preset; unknown custom config has no active id', () => {
    expect(findActivePresetId(base, ALL_PAINT_PRESETS)).not.toBe('');
    expect(findActivePresetId({ ...base, primary: '#123456' }, ALL_PAINT_PRESETS)).toBe('');
  });

  it('crackle preset matches itself and is reachable via material crackle', () => {
    expect(presetMatches(CRACKLE_PAINT_PRESET.paint, CRACKLE_PAINT_PRESET)).toBe(true);
    expect(findActivePresetId({ ...CRACKLE_PAINT_PRESET.paint, splitMode: 'single' }, ALL_PAINT_PRESETS)).toBe(
      CRACKLE_PAINT_PRESET.id
    );
  });
});

describe('F-PAINT-005 split sliders', () => {
  it('slider ranges follow spec', () => {
    expect(PAINT_SLIDER_LIST.map((rule) => rule.key)).toEqual([
      'gradient',
      'split1',
      'split2',
      'angle1',
      'angle2'
    ]);
    expect(PAINT_SLIDER_CONFIG.gradient).toMatchObject({ min: 0, max: 100, suffix: '%' });
    expect(PAINT_SLIDER_CONFIG.split1).toMatchObject({ min: 5, max: 95, suffix: '%' });
    expect(PAINT_SLIDER_CONFIG.split2).toMatchObject({ min: 5, max: 95, suffix: '%' });
    expect(PAINT_SLIDER_CONFIG.angle1).toMatchObject({ min: 0, max: 180, suffix: '°' });
    expect(PAINT_SLIDER_CONFIG.angle2).toMatchObject({ min: 0, max: 180, suffix: '°' });
  });

  it('disabled matrix: single all / dual split2+angle2 / triple none', () => {
    const keys = ['gradient', 'split1', 'split2', 'angle1', 'angle2'] as const;
    for (const key of keys) {
      expect(isSliderDisabled('single', key), key).toBe(true);
      expect(isSliderDisabled('triple', key), key).toBe(false);
    }
    expect(isSliderDisabled('dual', 'gradient')).toBe(false);
    expect(isSliderDisabled('dual', 'split1')).toBe(false);
    expect(isSliderDisabled('dual', 'angle1')).toBe(false);
    expect(isSliderDisabled('dual', 'split2')).toBe(true);
    expect(isSliderDisabled('dual', 'angle2')).toBe(true);
  });

  it('clamps boundaries and rounds; non-finite returns null', () => {
    expect(clampSliderValue('gradient', -5)).toBe(0);
    expect(clampSliderValue('gradient', 150)).toBe(100);
    expect(clampSliderValue('split1', 0)).toBe(5);
    expect(clampSliderValue('split1', 100)).toBe(95);
    expect(clampSliderValue('split2', -30)).toBe(5);
    expect(clampSliderValue('split2', 95)).toBe(95);
    expect(clampSliderValue('angle1', -10)).toBe(0);
    expect(clampSliderValue('angle1', 200)).toBe(180);
    expect(clampSliderValue('angle2', 90)).toBe(90);
    expect(clampSliderValue('angle1', 33.6)).toBe(34);
    expect(clampSliderValue('angle1', 33.4)).toBe(33);
    expect(clampSliderValue('gradient', Number.NaN)).toBeNull();
    expect(clampSliderValue('gradient', Number.POSITIVE_INFINITY)).toBeNull();
    expect(clampSliderValue('gradient', '20' as unknown as number)).toBeNull();
  });

  it('buildSliderPatch returns null for disabled sliders and invalid values', () => {
    expect(buildSliderPatch('single', 'gradient', 50)).toBeNull();
    expect(buildSliderPatch('dual', 'split2', 60)).toBeNull();
    expect(buildSliderPatch('dual', 'angle2', 60)).toBeNull();
    expect(buildSliderPatch('triple', 'gradient', Number.NaN)).toBeNull();
    expect(buildSliderPatch('dual', 'gradient', 120)).toEqual({ gradient: 100 });
    expect(buildSliderPatch('dual', 'split1', 2)).toEqual({ split1: 5 });
    expect(buildSliderPatch('dual', 'angle1', 400)).toEqual({ angle1: 180 });
    expect(buildSliderPatch('triple', 'split2', 88.8)).toEqual({ split2: 89 });
    expect(buildSliderPatch('triple', 'angle2', -4)).toEqual({ angle2: 0 });
  });

  it('output formats with % or ° suffix', () => {
    expect(formatSliderOutput('gradient', 50)).toBe('50%');
    expect(formatSliderOutput('split1', 33)).toBe('33%');
    expect(formatSliderOutput('split2', 66)).toBe('66%');
    expect(formatSliderOutput('angle1', 0)).toBe('0°');
    expect(formatSliderOutput('angle2', 180)).toBe('180°');
    expect(formatSliderOutput('angle1', 33.6)).toBe('34°');
  });
});

describe('F-PAINT-006 / 008 labels and spec text', () => {
  it('label maps cover all ids', () => {
    expect(PAINT_ZONE_LABELS).toEqual({ primary: '主色', secondary: '中段', accent: '副色', logo: 'LOGO' });
    expect(PAINT_MATERIAL_LABELS).toEqual({ solid: '纯色漆', crackle: '冰裂', chameleon: '变色龙' });
    expect(PAINT_FINISH_LABELS).toEqual({ gloss: '亮光', pearl: '珠光', metallic: '金属', matte: '哑光' });
    expect(SPLIT_MODE_LABELS).toEqual({ single: '单拼', dual: '双拼', triple: '三拼' });
  });

  it('spec card text follows split / material / finish', () => {
    expect(paintSpecText(base)).toBe('双拼 / 纯色漆 / 亮光');
    expect(paintSpecText({ ...base, splitMode: 'triple', material: 'crackle', finish: 'metallic' })).toBe(
      '三拼 / 冰裂 / 金属'
    );
    expect(paintSpecText({ ...base, splitMode: 'single', material: 'chameleon', finish: 'matte' })).toBe(
      '单拼 / 变色龙 / 哑光'
    );
  });

  it('colors text lists primary / secondary / accent in uppercase', () => {
    expect(paintColorsText(base)).toBe('#E9E7E2 · #C8A96A · #C8102E');
  });
});

describe('F-DATA-003 resolveBuildName', () => {
  it('trims and falls back to frame name when empty', () => {
    expect(resolveBuildName('  夜骑限定  ', 'LOGAN Aero')).toBe('夜骑限定');
    expect(resolveBuildName('', 'LOGAN Aero')).toBe('LOGAN Aero 定制方案');
    expect(resolveBuildName('   ', 'LOGAN Aero')).toBe('LOGAN Aero 定制方案');
  });

  it('caps at 40 chars', () => {
    const long = '涂'.repeat(60);
    const resolved = resolveBuildName(long, 'LOGAN Aero');
    expect(resolved).toHaveLength(40);
    expect(resolveBuildName('  ' + 'a'.repeat(50) + '  ', 'X')).toHaveLength(40);
  });
});
