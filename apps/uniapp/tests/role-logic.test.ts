import { describe, expect, it } from 'vitest';
import {
  AVATAR_LIMIT,
  AVATAR_NAME_MAX,
  AVATAR_STORAGE_KEY,
  BODY_HEIGHT_MAX,
  BODY_HEIGHT_MIN,
  BODY_WEIGHT_MAX,
  BODY_WEIGHT_MIN,
  FACE_SHAPES,
  GLOVE_STYLES,
  HAIR_COLORS,
  HAIR_STYLES,
  HELMET_STYLES,
  JERSEY_STYLES,
  LIMB_RATIO_MAX,
  LIMB_RATIO_MIN,
  SHOE_STYLES,
  SKIN_TONES,
  createAvatarStore,
  defaultGearParams,
  defaultHeadParams,
  makeAvatarConfig,
  normalizeAvatarConfig,
  normalizeAvatarHex,
  presetAvatarRecords,
  validateAvatarConfig
} from '../src/lib/avatar';
import {
  RIDER_CAMERA_MODES,
  RIDER_CURRENT_KEY,
  RIDER_LIMIT,
  RIDER_NAME_MAX,
  RIDER_STORAGE_KEY,
  createRiderStore
} from '../src/lib/riders';
import { buildShareHash, parseShareHash, SHARE_HASH_PREFIX } from '../src/lib/share';
import { DEFAULT_BUILD } from '../src/lib/catalog';
import type { AvatarConfig } from '../src/lib/types';

/** 最小内存 Storage，用于验证存储键写入与跨实例回读（不依赖 jsdom）。 */
class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
  keys(): string[] {
    return Array.from(this.map.keys());
  }
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** share 编解码会把颜色统一为小写（见 share.ts 的 decodeBuildState 口径）。 */
function lowerPaint(state: typeof DEFAULT_BUILD): typeof DEFAULT_BUILD {
  return {
    ...state,
    paint: {
      ...state.paint,
      primary: state.paint.primary.toLowerCase(),
      secondary: state.paint.secondary.toLowerCase(),
      accent: state.paint.accent.toLowerCase(),
      logo: state.paint.logo.toLowerCase()
    }
  };
}

describe('role page constants match the spec P0 ranges', () => {
  it('exposes the documented counts and limits', () => {
    expect(FACE_SHAPES).toHaveLength(6);
    expect(HAIR_STYLES).toHaveLength(8);
    expect(HELMET_STYLES).toHaveLength(5);
    expect(JERSEY_STYLES).toHaveLength(3);
    expect(GLOVE_STYLES).toHaveLength(3);
    expect(SHOE_STYLES).toHaveLength(3);
    expect(SKIN_TONES.length).toBeGreaterThanOrEqual(6);
    expect(HAIR_COLORS.length).toBeGreaterThanOrEqual(6);
    expect(AVATAR_LIMIT).toBe(8);
    expect(AVATAR_NAME_MAX).toBe(24);
    expect(AVATAR_STORAGE_KEY).toBe('logan-cycling-avatars-v1');
    expect([BODY_HEIGHT_MIN, BODY_HEIGHT_MAX]).toEqual([150, 200]);
    expect([BODY_WEIGHT_MIN, BODY_WEIGHT_MAX]).toEqual([0, 100]);
    expect([LIMB_RATIO_MIN, LIMB_RATIO_MAX]).toEqual([0.9, 1.1]);
  });
});

describe('normalizeAvatarConfig clamp semantics used by the role editor', () => {
  it('clamps height / weight index and falls back for non-finite numbers', () => {
    const base = makeAvatarConfig('clamp');
    expect(normalizeAvatarConfig({ ...base, body: { ...base.body, heightCm: 120 } }).body.heightCm).toBe(150);
    expect(normalizeAvatarConfig({ ...base, body: { ...base.body, heightCm: 999 } }).body.heightCm).toBe(200);
    expect(normalizeAvatarConfig({ ...base, body: { ...base.body, weightIndex: -7 } }).body.weightIndex).toBe(0);
    expect(normalizeAvatarConfig({ ...base, body: { ...base.body, weightIndex: 700 } }).body.weightIndex).toBe(100);
    expect(normalizeAvatarConfig({ ...base, body: { ...base.body, weightIndex: Number.NaN } }).body.weightIndex).toBe(50);
  });

  it('clamps limb ratios to 0.9–1.1 and rounds to hundredths via the UI step 0.01', () => {
    const base = makeAvatarConfig('limb');
    expect(normalizeAvatarConfig({ ...base, body: { ...base.body, armRatio: 0.5 } }).body.armRatio).toBe(0.9);
    expect(normalizeAvatarConfig({ ...base, body: { ...base.body, legRatio: 1.9 } }).body.legRatio).toBe(1.1);
    expect(normalizeAvatarConfig({ ...base, body: { ...base.body, armRatio: 0.93, legRatio: 1.07 } }).body).toMatchObject({
      armRatio: 0.93,
      legRatio: 1.07
    });
    expect(normalizeAvatarConfig({ ...base, body: { ...base.body, legRatio: Number.NaN } }).body.legRatio).toBe(1);
  });

  it('rescales body shape triple so it sums to ~100 (editor drags keep 100 exactly)', () => {
    const base = makeAvatarConfig('shape');
    const equal = normalizeAvatarConfig({ ...base, body: { ...base.body, bodyShape: { slim: 10, athletic: 10, sturdy: 10 } } });
    const sum = equal.body.bodyShape.slim + equal.body.bodyShape.athletic + equal.body.bodyShape.sturdy;
    expect(sum).toBeGreaterThanOrEqual(99);
    expect(sum).toBeLessThanOrEqual(101);
    const extremes = normalizeAvatarConfig({ ...base, body: { ...base.body, bodyShape: { slim: 200, athletic: 100, sturdy: 0 } } });
    expect(extremes.body.bodyShape).toEqual({ slim: 50, athletic: 50, sturdy: 0 });
    const zeros = normalizeAvatarConfig({ ...base, body: { ...base.body, bodyShape: { slim: 0, athletic: 0, sturdy: 0 } } });
    expect(zeros.body.bodyShape).toEqual({ slim: 0, athletic: 0, sturdy: 0 });
    const missing = normalizeAvatarConfig({ ...base, body: { ...base.body, bodyShape: {} } });
    expect(missing.body.bodyShape).toEqual({ slim: 30, athletic: 50, sturdy: 20 });
  });

  it('clamps facial sliders into their documented ranges', () => {
    const base = makeAvatarConfig('face');
    const head = defaultHeadParams();
    const low = normalizeAvatarConfig({
      ...base,
      head: { ...head, brow: { thickness: -5, angle: -90, height: -50 }, eyes: { size: 10, spacing: -90, lidFold: 999 }, nose: { width: -3, length: 300 }, mouth: { width: 300, curve: -90 } }
    });
    expect(low.head.brow).toEqual({ thickness: 0, angle: -30, height: -10 });
    expect(low.head.eyes).toEqual({ size: 60, spacing: -15, lidFold: 100 });
    expect(low.head.nose).toEqual({ width: 0, length: 100 });
    expect(low.head.mouth).toEqual({ width: 100, curve: -30 });
    const high = normalizeAvatarConfig({
      ...base,
      head: { ...head, brow: { thickness: 500, angle: 90, height: 50 }, eyes: { size: 999, spacing: 90, lidFold: -1 }, nose: { width: 300, length: -3 }, mouth: { width: -1, curve: 90 } }
    });
    expect(high.head.brow).toEqual({ thickness: 100, angle: 30, height: 10 });
    expect(high.head.eyes).toEqual({ size: 140, spacing: 15, lidFold: 0 });
    expect(high.head.nose).toEqual({ width: 100, length: 0 });
    expect(high.head.mouth).toEqual({ width: 0, curve: 30 });
  });

  it('truncates names to 24 chars and falls back invalid enums / colors', () => {
    const longName = '一二三四五六七八九十'.repeat(3);
    const config = normalizeAvatarConfig({
      version: 1,
      name: longName,
      body: { heightCm: 180, weightIndex: 40, bodyShape: { slim: 40, athletic: 40, sturdy: 20 }, armRatio: 1, legRatio: 1 },
      head: { ...defaultHeadParams(), faceShape: 'triangle', hairStyle: 'mohawk', hairColor: 'red', skinTone: 'green' },
      gear: { ...defaultGearParams(), helmet: 'cap', gloves: 'none', shoes: 'boots', jersey: { style: 'retro', usePaintLink: 'yes' as unknown as boolean, primaryOverride: 'blue', accentOverride: '#12ab34' } }
    });
    expect(config.name).toHaveLength(24);
    expect(config.head.faceShape).toBe('oval');
    expect(config.head.hairStyle).toBe('short');
    expect(config.head.hairColor).toBe('#2E2018');
    expect(config.head.skinTone).toBe('#E8B48C');
    expect(config.gear.helmet).toBe('road');
    expect(config.gear.jersey.style).toBe('club');
    expect(config.gear.jersey.primaryOverride).toBe('#E9E7E2');
    expect(config.gear.jersey.accentOverride).toBe('#12AB34');
    expect(config.gear.gloves).toBe('none');
    expect(config.gear.shoes).toBe('road');
  });

  it('normalizeAvatarHex returns uppercase #RRGGBB or the fallback', () => {
    expect(normalizeAvatarHex('#abc', '#112233')).toBe('#112233');
    expect(normalizeAvatarHex('ff00aa', '#112233')).toBe('#112233');
    expect(normalizeAvatarHex('#ff00aa', '#112233')).toBe('#FF00AA');
    expect(normalizeAvatarHex(undefined, '#445566')).toBe('#445566');
  });

  it('validates the normalized config and rejects out-of-range payloads', () => {
    const preset = presetAvatarRecords()[0];
    expect(validateAvatarConfig(clone(preset))).not.toBeNull();
    expect(validateAvatarConfig({ ...clone(preset), name: 'x'.repeat(25) })).toBeNull();
    expect(validateAvatarConfig({ ...clone(preset), body: { ...preset.body, heightCm: 201 } })).toBeNull();
    expect(validateAvatarConfig({ ...clone(preset), gear: { ...preset.gear, jersey: { ...preset.gear.jersey, style: 'retro' } } })).toBeNull();
    expect(validateAvatarConfig(null)).toBeNull();
  });
});

describe('three presets (logan-club default / sprint-ace / endure-veteran)', () => {
  it('ships exactly the three P0 presets with logan-club as the only default', () => {
    const presets = presetAvatarRecords();
    expect(presets.map((item) => item.id)).toEqual(['preset-logan-club', 'preset-sprint-ace', 'preset-endure-veteran']);
    expect(presets.map((item) => item.name)).toEqual(['logan-club', 'sprint-ace', 'endure-veteran']);
    expect(presets.filter((item) => item.isDefault).map((item) => item.id)).toEqual(['preset-logan-club']);
  });

  it('presets are normalized and within every range so the editor can load them', () => {
    for (const preset of presetAvatarRecords()) {
      const normalized = normalizeAvatarConfig(clone(preset));
      expect(normalized.body.heightCm).toBeGreaterThanOrEqual(BODY_HEIGHT_MIN);
      expect(normalized.body.heightCm).toBeLessThanOrEqual(BODY_HEIGHT_MAX);
      expect(normalized.body.armRatio).toBeGreaterThanOrEqual(LIMB_RATIO_MIN);
      expect(normalized.body.legRatio).toBeLessThanOrEqual(LIMB_RATIO_MAX);
      expect(validateAvatarConfig(clone(preset))).not.toBeNull();
      expect(SKIN_TONES).toContain(normalized.head.skinTone);
      expect(HAIR_COLORS).toContain(normalized.head.hairColor);
    }
  });

  it('share hash #b=&a= round-trips the default build plus a preset avatar', () => {
    const preset = presetAvatarRecords()[1];
    const hash = buildShareHash(DEFAULT_BUILD, clone(preset));
    expect(hash.startsWith(`${SHARE_HASH_PREFIX}`)).toBe(true);
    expect(hash).toContain('&a=');
    const parsed = parseShareHash(hash);
    expect(parsed.bike).toEqual(lowerPaint(DEFAULT_BUILD));
    expect(parsed.hasAvatarSegment).toBe(true);
    expect(parsed.avatar).not.toBeNull();
    // 形象段只编码外观参数，不编码名字（decodeAvatarConfig 的 name 为空串，由页面落库时命名为「分享形象」）
    expect(parsed.avatar?.name).toBe('');
    // 形象段是 63 级量化编码（heightCm 逐厘米无损，其余滑杆/颜色每级 ±1 的量化误差），
    // 因此往返断言枚举与结构无损、数值落在量化容差内，且结果仍通过严格校验。
    const decoded = normalizeAvatarConfig(parsed.avatar);
    const expected = normalizeAvatarConfig(clone(preset));
    expect(validateAvatarConfig(decoded)).not.toBeNull();
    expect(decoded.head.faceShape).toBe(expected.head.faceShape);
    expect(decoded.head.hairStyle).toBe(expected.head.hairStyle);
    expect(decoded.gear.helmet).toBe(expected.gear.helmet);
    expect(decoded.gear.jersey.style).toBe(expected.gear.jersey.style);
    expect(decoded.body.heightCm).toBe(expected.body.heightCm);
    expect(Math.abs(decoded.body.weightIndex - expected.body.weightIndex)).toBeLessThanOrEqual(1);
    expect(Math.abs(decoded.head.eyes.size - expected.head.eyes.size)).toBeLessThanOrEqual(2);
    expect(Math.abs(decoded.body.bodyShape.athletic - expected.body.bodyShape.athletic)).toBeLessThanOrEqual(2);
    expect(decoded.body.armRatio).toBeCloseTo(expected.body.armRatio, 1);
    // 两次编码稳定（幂等）：再编再解与第一次解码结果一致
    const again = parseShareHash(buildShareHash(DEFAULT_BUILD, decoded)).avatar;
    expect(again).toEqual(parsed.avatar);
  });

  it('share hash without avatar has no a= segment and reports hasAvatarSegment=false', () => {
    const hash = buildShareHash(DEFAULT_BUILD, null);
    expect(hash).not.toContain('&a=');
    const parsed = parseShareHash(hash);
    expect(parsed.hasAvatarSegment).toBe(false);
    expect(parsed.avatar).toBeNull();
    expect(parsed.bike).toEqual(lowerPaint(DEFAULT_BUILD));
  });
});

describe('avatar store: storage key, seed, limit, eviction, refresh and isolation', () => {
  it('seeds the three presets on first run and writes only logan-cycling-avatars-v1', () => {
    const storage = new MemoryStorage();
    const store = createAvatarStore(storage);
    const avatars = store.getAvatars();
    expect(avatars.map((item) => item.id)).toEqual(['preset-logan-club', 'preset-sprint-ace', 'preset-endure-veteran']);
    expect(store.getActiveAvatarId()).toBe('preset-logan-club');
    expect(storage.keys()).toEqual([AVATAR_STORAGE_KEY]);
    expect(storage.getItem(AVATAR_STORAGE_KEY)).toContain('"version":1');
    expect(storage.keys()).not.toContain(RIDER_STORAGE_KEY);
    expect(storage.keys()).not.toContain(RIDER_CURRENT_KEY);
  });

  it('a fresh store on the same storage re-reads every saved change (refresh回读)', () => {
    const storage = new MemoryStorage();
    const store = createAvatarStore(storage);
    const created = store.createAvatar(makeAvatarConfig('刷新测试'), '刷新测试');
    expect(created).not.toBeNull();
    store.updateAvatar(created!.id, { name: '刷新后的名字', body: { ...created!.body, heightCm: 188 } });
    store.setActiveAvatar(created!.id);

    const rehydrated = createAvatarStore(storage);
    const reloaded = rehydrated.getAvatars().find((item) => item.id === created!.id);
    expect(reloaded?.name).toBe('刷新后的名字');
    expect(reloaded?.body.heightCm).toBe(188);
    expect(rehydrated.getActiveAvatarId()).toBe(created!.id);
  });

  it('recovers from corrupted storage or foreign keys without touching them', () => {
    const storage = new MemoryStorage();
    storage.setItem(AVATAR_STORAGE_KEY, '{not-json');
    storage.setItem('unrelated-key', 'keep-me');
    const store = createAvatarStore(storage);
    expect(store.getAvatars()).toHaveLength(3);
    expect(storage.getItem('unrelated-key')).toBe('keep-me');
  });

  it('keeps at most 8 avatars, evicting the earliest non-default and protecting the default', () => {
    const storage = new MemoryStorage();
    const store = createAvatarStore(storage);
    const ids: string[] = [];
    // 3 个预设 + 6 次新建 = 9 > 上限 8：按创建顺序淘汰最早的非默认形象（sprint-ace），
    // 受保护的默认形象 logan-club 与后创建的 endure-veteran 保留。
    for (let i = 0; i < 6; i += 1) {
      const created = store.createAvatar(makeAvatarConfig(`形象${i}`), `形象${i}`);
      expect(created).not.toBeNull();
      ids.push(created!.id);
    }
    expect(store.getAvatars()).toHaveLength(AVATAR_LIMIT);
    const list = store.getAvatars();
    expect(list[0].id).toBe('preset-logan-club');
    expect(list[0].isDefault).toBe(true);
    expect(list.map((item) => item.id)).not.toContain('preset-sprint-ace');
    expect(list.map((item) => item.id)).toContain('preset-endure-veteran');
    expect(list.map((item) => item.id)).toContain(ids[0]);
    expect(list.map((item) => item.id)).toContain(ids[ids.length - 1]);
  });

  it('cannot delete the default avatar; set another default, then delete the old one', () => {
    const store = createAvatarStore(new MemoryStorage());
    const custom = store.createAvatar(makeAvatarConfig('可删除'), '可删除');
    expect(custom).not.toBeNull();
    expect(store.deleteAvatar('preset-logan-club')).toBe(false);
    expect(store.setDefaultAvatar(custom!.id)).toBe(true);
    expect(store.getAvatars().find((item) => item.isDefault)?.id).toBe(custom!.id);
    expect(store.deleteAvatar('preset-logan-club')).toBe(true);
    expect(store.getAvatars().some((item) => item.id === 'preset-logan-club')).toBe(false);
    expect(store.getAvatars().filter((item) => item.isDefault)).toHaveLength(1);
  });

  it('updateAvatar truncates renamed names to 24 chars and keeps the active id valid after delete', () => {
    const store = createAvatarStore(new MemoryStorage());
    const custom = store.createAvatar(makeAvatarConfig('旧名'), '旧名');
    expect(custom).not.toBeNull();
    store.updateAvatar(custom!.id, { name: '名'.repeat(30) });
    expect(store.getAvatars().find((item) => item.id === custom!.id)?.name).toHaveLength(AVATAR_NAME_MAX);
    expect(store.getActiveAvatarId()).toBe(custom!.id);
    expect(store.deleteAvatar(custom!.id)).toBe(true);
    expect(store.getActiveAvatarId()).toBe('preset-logan-club');
  });

  it('export JSON → import JSON round-trips, skips invalid entries and tolerates overflow', () => {
    const source = createAvatarStore(new MemoryStorage());
    const custom = source.createAvatar(makeAvatarConfig('导出形象'), '导出形象');
    source.updateAvatar(custom!.id, { body: { ...custom!.body, heightCm: 196, armRatio: 1.08 } });
    const exported = JSON.parse(source.exportJson()) as { version: number; activeId: string | null; avatars: AvatarConfig[] };
    expect(exported.version).toBe(1);
    expect(exported.avatars).toHaveLength(4);

    const targetStorage = new MemoryStorage();
    const target = createAvatarStore(targetStorage);
    const result = target.importJson(JSON.stringify(exported));
    expect(result).toEqual({ imported: 4, skipped: 0 });
    const importedCustom = target.getAvatars().find((item) => item.name === '导出形象');
    expect(importedCustom).toBeDefined();
    expect(importedCustom?.body.heightCm).toBe(196);
    expect(importedCustom?.body.armRatio).toBe(1.08);

    // 数组形态也接受；非法条目计入 skipped，不阻断合法条目
    const mixed = target.importJson(JSON.stringify([
      { ...makeAvatarConfig('数组导入'), version: 1 },
      { version: 1, name: 123 },
      null
    ]));
    expect(mixed).toEqual({ imported: 1, skipped: 2 });
    expect(target.importJson('not-json')).toEqual({ imported: 0, skipped: 1 });
    expect(target.importJson('{"foo":1}')).toEqual({ imported: 0, skipped: 1 });

    // lib 导入不校验 8 条上限：连续导入足够多合法形象后会超出 AVATAR_LIMIT（页面负责提示手动删除）
    for (let i = 0; i < 6; i += 1) {
      const batch = target.importJson(JSON.stringify([makeAvatarConfig(`批量${i}`), makeAvatarConfig(`批量${i}b`)]));
      expect(batch.imported).toBe(2);
    }
    expect(target.getAvatars().length).toBeGreaterThan(AVATAR_LIMIT);
  });

  it('rider store is isolated from the avatar key and uses its own two keys', () => {
    const storage = new MemoryStorage();
    const riders = createRiderStore(storage);
    const current = riders.getCurrent();
    expect(current).not.toBeNull();
    expect(storage.getItem(RIDER_STORAGE_KEY)).not.toBeNull();
    // 当前骑手键只在显式切换时写入；首次运行按默认档案解析，不臆造写入
    expect(storage.getItem(RIDER_CURRENT_KEY)).toBeNull();
    expect(riders.setCurrentId(current!.id)).toBe(true);
    expect(storage.getItem(RIDER_CURRENT_KEY)).toBe(current!.id);
    expect(storage.getItem(AVATAR_STORAGE_KEY)).toBeNull();
    expect(RIDER_LIMIT).toBe(8);
    expect(RIDER_NAME_MAX).toBe(16);
    expect(RIDER_CAMERA_MODES).toEqual(['follow', 'front', 'firstPerson']);
    // 同一个 storage 上 avatar store 仍能独立初始化，不会污染骑手键
    createAvatarStore(storage);
    expect(JSON.parse(storage.getItem(RIDER_STORAGE_KEY) as string).version).toBe(1);
  });
});
