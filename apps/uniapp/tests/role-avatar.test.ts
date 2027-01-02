import { describe, expect, it } from 'vitest';
import {
  AVATAR_LIMIT,
  createAvatarStore,
  decodeAvatarConfig,
  encodeAvatarConfig,
  makeAvatarConfig,
  normalizeAvatarConfig,
  presetAvatarRecords,
} from '../src/lib/avatar';
import { buildShareHash, parseShareHash, SHARE_HASH_PREFIX } from '../src/lib/share';
import { DEFAULT_BUILD } from '../src/lib/catalog';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length(): number {
      return map.size;
    },
    clear(): void {
      map.clear();
    },
    getItem(key: string): string | null {
      return map.has(key) ? (map.get(key) as string) : null;
    },
    key(index: number): string | null {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string): void {
      map.delete(key);
    },
    setItem(key: string, value: string): void {
      map.set(key, String(value));
    },
  };
}

describe('avatar codec', () => {
  it('round-trips a config through encode/decode', () => {
    const config = makeAvatarConfig('logan', {
      head: { faceShape: 'square', hairStyle: 'curly', hairColor: '#A9713B', skinTone: '#D9A276', brow: { thickness: 40, angle: 10, height: 3 }, eyes: { size: 110, spacing: 4, lidFold: 60 }, nose: { width: 44, length: 58 }, mouth: { width: 62, curve: -6 } },
      gear: { helmet: 'aero', jersey: { style: 'race', usePaintLink: false }, gloves: 'full', shoes: 'mtb' },
    });
    const token = encodeAvatarConfig(config);
    expect(token).toHaveLength(33);
    const decoded = decodeAvatarConfig(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.name).toBe('');
    expect(decoded?.head.faceShape).toBe('square');
    expect(decoded?.head.hairStyle).toBe('curly');
    expect(decoded?.head.hairColor).toBe('#A9713B');
    expect(decoded?.head.skinTone).toBe('#D9A276');
    expect(decoded?.gear.helmet).toBe('aero');
    expect(decoded?.gear.jersey.style).toBe('race');
    expect(decoded?.gear.jersey.usePaintLink).toBe(false);
    expect(decoded?.gear.gloves).toBe('full');
    expect(decoded?.gear.shoes).toBe('mtb');
    expect(decoded?.body.heightCm).toBe(175);
    expect(decoded?.body.armRatio).toBeCloseTo(1, 2);
    expect(decoded?.head.eyes.size).toBe(110);
    expect(decoded?.head.mouth.curve).toBe(-6);
  });

  it('rejects malformed avatar tokens with null', () => {
    expect(decodeAvatarConfig('')).toBeNull();
    expect(decodeAvatarConfig('not-a-token')).toBeNull();
    expect(decodeAvatarConfig('a'.repeat(33))).toBeNull();
    expect(decodeAvatarConfig(encodeAvatarConfig(makeAvatarConfig('x')).slice(0, 20))).toBeNull();
    expect(decodeAvatarConfig(`${encodeAvatarConfig(makeAvatarConfig('x'))}!`)).toBeNull();
  });

  it('rejects out-of-range enum indices inside a valid-length token', () => {
    const token = encodeAvatarConfig(makeAvatarConfig('x')).split('');
    token[1] = 'v';
    expect(decodeAvatarConfig(token.join(''))).toBeNull();
  });
});

describe('avatar normalize', () => {
  it('clamps garbage input into a valid config', () => {
    const normalized = normalizeAvatarConfig({
      version: 1,
      name: 42,
      body: { heightCm: 999, weightIndex: -5, bodyShape: { slim: 'x' }, armRatio: 9, legRatio: 0.1 },
      head: { faceShape: 'alien', hairStyle: 'nope', hairColor: 'zzz', skinTone: 'zzz' },
      gear: { helmet: 'party', jersey: { style: 'no', usePaintLink: 'yes' }, gloves: 'no', shoes: 'no' },
    });
    expect(normalized.name).toBe('骑手');
    expect(normalized.body.heightCm).toBe(200);
    expect(normalized.body.weightIndex).toBe(0);
    expect(normalized.body.bodyShape.slim).toBe(30);
    expect(normalized.body.armRatio).toBe(1.1);
    expect(normalized.body.legRatio).toBe(0.9);
    expect(normalized.head.faceShape).toBe('oval');
    expect(normalized.head.hairStyle).toBe('short');
    expect(normalized.gear.helmet).toBe('road');
    expect(normalized.gear.jersey.usePaintLink).toBe(true);
    expect(normalized.gear.jersey.style).toBe('club');
  });
});

describe('avatar store persistence', () => {
  it('seeds presets on first run and persists across store instances', () => {
    const storage = createMemoryStorage();
    const store = createAvatarStore(storage);
    expect(store.getAvatars()).toHaveLength(3);
    expect(store.getActiveAvatarId()).toBe('preset-logan-club');
    const reopened = createAvatarStore(storage);
    expect(reopened.getAvatars()).toHaveLength(3);
    expect(reopened.getActiveAvatarId()).toBe('preset-logan-club');
  });

  it('persists create/update/rename/delete/active through localStorage', () => {
    const storage = createMemoryStorage();
    const store = createAvatarStore(storage);
    const created = store.createAvatar(makeAvatarConfig('test-1', { body: { heightCm: 188 } }), 'test-1');
    expect(created).not.toBeNull();
    store.setActiveAvatar(created!.id);
    store.updateAvatar(created!.id, { name: 'test-2' });
    const reopened = createAvatarStore(storage);
    expect(reopened.getActiveAvatarId()).toBe(created!.id);
    const renamed = reopened.getAvatars().find((item) => item.id === created!.id);
    expect(renamed?.name).toBe('test-2');
    expect(renamed?.body.heightCm).toBe(188);
    expect(reopened.deleteAvatar(created!.id)).toBe(true);
    expect(reopened.getAvatars()).toHaveLength(3);
  });

  it('protects the default record from deletion', () => {
    const store = createAvatarStore(createMemoryStorage());
    expect(store.deleteAvatar('preset-logan-club')).toBe(false);
    expect(store.getAvatars()).toHaveLength(3);
  });

  it('evicts the earliest non-default record beyond the limit', () => {
    const store = createAvatarStore(createMemoryStorage());
    const created: string[] = [];
    for (let i = 0; i < AVATAR_LIMIT - 3; i += 1) {
      const record = store.createAvatar(makeAvatarConfig(`extra-${i}`), `extra-${i}`);
      expect(record).not.toBeNull();
      created.push(record!.id);
    }
    expect(store.getAvatars()).toHaveLength(AVATAR_LIMIT);
    const overflow = store.createAvatar(makeAvatarConfig('overflow'), 'overflow');
    expect(overflow).not.toBeNull();
    expect(store.getAvatars()).toHaveLength(AVATAR_LIMIT);
    expect(store.getAvatars().some((item) => item.id === 'preset-sprint-ace')).toBe(false);
    expect(store.getAvatars().some((item) => item.id === 'preset-logan-club')).toBe(true);
    expect(store.getAvatars().some((item) => item.id === created[0])).toBe(true);
    expect(store.getAvatars().some((item) => item.id === overflow!.id)).toBe(true);
  });
});

describe('avatar share segment', () => {
  it('builds and parses a two-segment share hash independently', () => {
    const avatar = presetAvatarRecords()[0];
    const hash = buildShareHash(DEFAULT_BUILD, avatar);
    expect(hash.startsWith(SHARE_HASH_PREFIX)).toBe(true);
    expect(hash).toContain('b=');
    expect(hash).toContain('&a=');
    const parsed = parseShareHash(hash);
    expect(parsed.bike).not.toBeNull();
    expect(parsed.avatar).not.toBeNull();
    expect(parsed.avatar?.head.faceShape).toBe(avatar.head.faceShape);
    expect(parsed.avatar?.body.heightCm).toBe(avatar.body.heightCm);
  });

  it('keeps bike loading when the avatar segment is corrupt', () => {
    const hash = `${buildShareHash(DEFAULT_BUILD, presetAvatarRecords()[0])}&a=zzz-invalid`;
    const parsed = parseShareHash(hash);
    expect(parsed.bike).not.toBeNull();
    expect(parsed.avatar).toBeNull();
    expect(parsed.hasAvatarSegment).toBe(true);
  });

  it('still parses legacy bike-only hashes', () => {
    const parsed = parseShareHash(buildShareHash(DEFAULT_BUILD));
    expect(parsed.bike).not.toBeNull();
    expect(parsed.avatar).toBeNull();
    expect(parsed.hasAvatarSegment).toBe(false);
  });
});
