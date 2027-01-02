import { describe, expect, it } from 'vitest';
import {
  RIDER_CAMERA_MODES,
  RIDER_CURRENT_KEY,
  RIDER_LIMIT,
  RIDER_NAME_MAX,
  RIDER_STORAGE_KEY,
  createRiderStore,
  decodeRidersPayload,
  defaultRiderProfile,
  normalizeRiderProfile,
  validateRiderProfile,
} from '../src/lib/riders';

function createMemoryStorage(seed: Record<string, string> = {}): Storage {
  const map = new Map<string, string>(Object.entries(seed));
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

describe('rider codec', () => {
  it('keeps the storage contract on the default profile', () => {
    const record = defaultRiderProfile();
    expect(record.id).toBe('rider-default');
    expect(record).toMatchObject({ handedness: 'right', posture: 'auto', cameraDefault: 'follow', isDefault: true });
    expect(validateRiderProfile(record)).not.toBeNull();
  });

  it('rejects invalid records instead of silently fixing them', () => {
    const good = defaultRiderProfile();
    expect(validateRiderProfile({ ...good, id: 'x-1' })).toBeNull();
    expect(validateRiderProfile({ ...good, name: '' })).toBeNull();
    expect(validateRiderProfile({ ...good, name: 'x'.repeat(RIDER_NAME_MAX + 1) })).toBeNull();
    expect(validateRiderProfile({ ...good, handedness: 'middle' })).toBeNull();
    expect(validateRiderProfile({ ...good, posture: 'aero' })).toBeNull();
    expect(validateRiderProfile({ ...good, cameraDefault: 'orbit' })).toBeNull();
    expect(validateRiderProfile({ ...good, isDefault: 'yes' })).toBeNull();
    expect(validateRiderProfile({ ...good, createdAt: Number.NaN })).toBeNull();
    expect(validateRiderProfile(null)).toBeNull();
    expect(validateRiderProfile('rider')).toBeNull();
  });

  it('drops invalid entries with a count and discards unknown payload versions', () => {
    const good = defaultRiderProfile();
    const payload = JSON.stringify({ version: 1, riders: [good, { ...good, id: 'bad' }, 'junk'] });
    const decoded = decodeRidersPayload(payload);
    expect(decoded).not.toBeNull();
    expect(decoded?.riders).toHaveLength(1);
    expect(decoded?.invalidCount).toBe(2);
    expect(decodeRidersPayload(JSON.stringify({ version: 99, riders: [good] }))).toBeNull();
    expect(decodeRidersPayload('not-json{')).toBeNull();
    expect(decodeRidersPayload(null)).toBeNull();
  });

  it('clamps unknown fields through the normalize path', () => {
    const normalized = normalizeRiderProfile({ handedness: 'up', posture: 'no', cameraDefault: 'side', name: '   ' });
    expect(normalized).toMatchObject({ handedness: 'right', posture: 'auto', cameraDefault: 'follow', name: '骑手' });
    expect(normalizeRiderProfile({ name: 'x'.repeat(30) }).name).toHaveLength(RIDER_NAME_MAX);
  });
});

describe('rider store persistence', () => {
  it('seeds the default profile on first run and persists across instances', () => {
    const storage = createMemoryStorage();
    const store = createRiderStore(storage);
    expect(store.getRiders()).toHaveLength(1);
    expect(store.getCurrentId()).toBe('rider-default');
    const reopened = createRiderStore(storage);
    expect(reopened.getRiders()).toHaveLength(1);
    expect(reopened.getCurrentId()).toBe('rider-default');
    expect(JSON.parse(storage.getItem(RIDER_STORAGE_KEY) as string).version).toBe(1);
  });

  it('persists create/update/switch/delete through the storage keys', () => {
    const storage = createMemoryStorage();
    const store = createRiderStore(storage);
    const created = store.createRider('测试骑手');
    expect(created).not.toBeNull();
    store.updateRider(created!.id, { cameraDefault: 'firstPerson', handedness: 'left', posture: 'drops', name: '改名骑手' });
    store.setCurrentId(created!.id);
    const reopened = createRiderStore(storage);
    expect(reopened.getCurrentId()).toBe(created!.id);
    const updated = reopened.getRiders().find((item) => item.id === created!.id);
    expect(updated).toMatchObject({ name: '改名骑手', cameraDefault: 'firstPerson', handedness: 'left', posture: 'drops' });
    expect(updated?.id).toBe(created!.id);
    expect(reopened.deleteRider(created!.id)).toBe(true);
    expect(reopened.getRiders()).toHaveLength(1);
  });

  it('keeps the current-rider key separate from the list payload', () => {
    const storage = createMemoryStorage();
    const store = createRiderStore(storage);
    const created = store.createRider('第二人')!;
    store.setCurrentId(created.id);
    expect(storage.getItem(RIDER_CURRENT_KEY)).toBe(created.id);
    // 当前键损坏时回退到默认档案，不影响列表。
    storage.setItem(RIDER_CURRENT_KEY, 'rider-gone');
    const reopened = createRiderStore(storage);
    expect(reopened.getCurrentId()).toBe('rider-default');
    // 非法当前键内容同样回退。
    storage.setItem(RIDER_CURRENT_KEY, 'garbage');
    expect(createRiderStore(storage).getCurrentId()).toBe('rider-default');
  });

  it('reassigns the default flag to the newest rider when the default is deleted', () => {
    const store = createRiderStore(createMemoryStorage());
    const second = store.createRider('乙')!;
    const third = store.createRider('丙')!;
    expect(store.deleteRider('rider-default')).toBe(true);
    const riders = store.getRiders();
    expect(riders.find((item) => item.isDefault)?.id).toBe(third.id);
    expect(riders.map((item) => item.id)).toEqual([second.id, third.id]);
  });

  it('refuses to delete the last rider and caps the list at the limit', () => {
    const store = createRiderStore(createMemoryStorage());
    expect(store.deleteRider('rider-default')).toBe(false);
    expect(store.getRiders()).toHaveLength(1);
    for (let i = 0; i < RIDER_LIMIT - 1; i += 1) {
      expect(store.createRider(`骑手${i}`)).not.toBeNull();
    }
    expect(store.getRiders()).toHaveLength(RIDER_LIMIT);
    expect(store.createRider('超限')).toBeNull();
    expect(store.getRiders()).toHaveLength(RIDER_LIMIT);
  });

  it('protects the current id and identity fields on update', () => {
    const store = createRiderStore(createMemoryStorage());
    const created = store.createRider('原始')!;
    expect(store.setCurrentId('rider-missing')).toBe(false);
    expect(store.updateRider('rider-missing', { name: '幽灵' })).toBe(false);
    store.updateRider(created.id, { name: '改写', posture: 'hoods' });
    const record = store.getRiders().find((item) => item.id === created.id);
    expect(record).toMatchObject({ name: '改写', posture: 'hoods', handedness: 'right', cameraDefault: 'follow' });
    expect(record?.createdAt).toBe(created.createdAt);
    expect(record?.isDefault).toBe(false);
    expect(store.getRiders()[0].id).toBe('rider-default');
    expect(store.setDefaultRider(created.id)).toBe(true);
    expect(store.getRiders().find((item) => item.isDefault)?.id).toBe(created.id);
  });

  it('notifies subscribers on every mutation', () => {
    const store = createRiderStore(createMemoryStorage());
    let events = 0;
    const unsubscribe = store.subscribe(() => {
      events += 1;
    });
    const created = store.createRider('订阅')!;
    store.updateRider(created.id, { name: '订阅2' });
    store.setCurrentId(created.id);
    expect(events).toBe(3);
    unsubscribe();
    store.setCurrentId('rider-default');
    expect(events).toBe(3);
  });
});

describe('ride camera mode table', () => {
  it('matches the three-state cycle order of the HUD', () => {
    expect(RIDER_CAMERA_MODES).toEqual(['follow', 'front', 'firstPerson']);
  });
});
