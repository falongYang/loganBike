import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ATTRIBUTE_KEYS,
  DEFAULT_BUILD,
  DEFAULT_PAINT,
  FRAMES,
  GROUPSETS,
  PAINT_COLORS,
  WHEELSETS
} from '../src/catalog';
import { computeSummary, createStore, STORAGE_KEY } from '../src/store';
import type { Attributes } from '../src/types';

function fakeStorage(initial?: string) {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(STORAGE_KEY, initial);
  return {
    getItem: vi.fn((key: string) => data.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      data.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      data.delete(key);
    }),
    clear: vi.fn(() => {
      data.clear();
    })
  };
}

function expectAttributes(actual: Attributes, expected: Attributes): void {
  for (const key of ATTRIBUTE_KEYS) {
    expect(actual[key]).toBeCloseTo(expected[key], 10);
  }
}

beforeEach(() => {
  vi.stubGlobal('localStorage', undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('catalog', () => {
  it('contains the required catalog sizes and unique ids', () => {
    expect(FRAMES).toHaveLength(6);
    expect(WHEELSETS).toHaveLength(19);
    expect(GROUPSETS).toHaveLength(4);
    expect(PAINT_COLORS).toHaveLength(24);

    const componentIds = [...FRAMES, ...WHEELSETS, ...GROUPSETS].map((item) => item.id);
    expect(new Set(componentIds).size).toBe(componentIds.length);
    expect(new Set(PAINT_COLORS.map((color) => color.id)).size).toBe(PAINT_COLORS.length);
    expect(FRAMES.some((frame) => frame.id === DEFAULT_BUILD.frameId)).toBe(true);
    expect(GROUPSETS.map((groupset) => groupset.name)).toEqual([
      '105 Di2',
      'ULTEGRA Di2',
      'DURA-ACE Di2',
      'SRAM RED AXS'
    ]);
  });

  it('carries positive 56cm frame geometry on every frame', () => {
    for (const frame of FRAMES) {
      expect(frame.geometry.stack).toBeGreaterThan(480);
      expect(frame.geometry.stack).toBeLessThan(650);
      expect(frame.geometry.reach).toBeGreaterThan(360);
      expect(frame.geometry.reach).toBeLessThan(430);
      expect(frame.geometry.headAngle).toBeGreaterThan(70);
      expect(frame.geometry.headAngle).toBeLessThan(76);
      expect(frame.geometry.seatAngle).toBeGreaterThan(72);
      expect(frame.geometry.seatAngle).toBeLessThan(78);
      expect(frame.geometry.wheelbase).toBeGreaterThan(970);
      expect(frame.geometry.wheelbase).toBeLessThan(1060);
    }
  });

  it('keeps weights, prices and paint values internally valid', () => {
    for (const item of [...FRAMES, ...WHEELSETS, ...GROUPSETS]) {
      expect(item.weight).toBeGreaterThan(0);
      expect(item.price).toBeGreaterThan(0);
      for (const key of ATTRIBUTE_KEYS) {
        expect(Number.isFinite(item.attributes[key])).toBe(true);
      }
    }
    for (const color of PAINT_COLORS) {
      expect(color.hex).toMatch(/^#[0-9a-f]{6}$/i);
    }
    expect(DEFAULT_BUILD.paint).toEqual(DEFAULT_PAINT);
  });
});

describe('computeSummary', () => {
  it('matches the hand-calculated default build', () => {
    const store = createStore();
    const summary = store.getSummary();
    expect(summary).toEqual(computeSummary(DEFAULT_BUILD));
    expect(summary.weight).toBe(4.643);
    expect(summary.price).toBe(83780);
    expectAttributes(summary.attributes, {
      aero: 95.6,
      lightweight: 94,
      stiffness: 100,
      handling: 98,
      comfort: 88.4
    });
    expect(summary.compareAttributes).toEqual({
      aero: 0,
      lightweight: 0,
      stiffness: 0,
      handling: 0,
      comfort: 0
    });
  });

  it('changes front and rear wheels independently in weight, price and attributes', () => {
    const store = createStore();
    store.setWheel('front', 'zipp-454-nsw');
    const frontChanged = store.getSummary();
    expect(frontChanged.frontWheel.id).toBe('zipp-454-nsw');
    expect(frontChanged.rearWheel.id).toBe(DEFAULT_BUILD.rearWheelId);
    expect(frontChanged.weight).toBe(4.583);
    expect(frontChanged.price).toBe(90780);
    expectAttributes(frontChanged.attributes, {
      aero: 99.6,
      lightweight: 97,
      stiffness: 100,
      handling: 97,
      comfort: 85.4
    });

    store.setWheel('rear', 'bora-ultra-wto-45');
    const rearChanged = store.getSummary();
    expect(rearChanged.frontWheel.id).toBe('zipp-454-nsw');
    expect(rearChanged.rearWheel.id).toBe('bora-ultra-wto-45');
    expect(rearChanged.weight).toBe(4.486);
    expect(rearChanged.price).toBe(94780);
    expectAttributes(rearChanged.attributes, {
      aero: 98.6,
      lightweight: 100,
      stiffness: 100,
      handling: 99.5,
      comfort: 86.4
    });
    expect(rearChanged.compareAttributes.aero).toBeCloseTo(3, 10);
    expect(rearChanged.compareAttributes.lightweight).toBeCloseTo(6, 10);
  });

  it('clamps attributes to 40–100 and compares against the default build', () => {
    const store = createStore();
    store.setFrame('logan-venge');
    store.setWheel('front', 'enve-ses-6-7');
    store.setWheel('rear', 'enve-ses-6-7');
    store.setGroupSet('105-di2');
    const summary = store.getSummary();
    expect(summary.attributes.aero).toBe(100);
    expect(summary.attributes.comfort).toBe(40);
    for (const key of ATTRIBUTE_KEYS) {
      expect(summary.attributes[key]).toBeGreaterThanOrEqual(40);
      expect(summary.attributes[key]).toBeLessThanOrEqual(100);
    }
    expect(summary.compareAttributes.aero).toBeCloseTo(4.4, 10);
    expect(summary.compareAttributes.comfort).toBeCloseTo(-48.4, 10);
  });

  it('recalculates weight, price and attributes when the groupset changes', () => {
    const store = createStore();
    store.setGroupSet('105-di2');
    const summary = store.getSummary();
    expect(summary.groupset.id).toBe('105-di2');
    expect(summary.weight).toBe(5.197);
    expect(summary.price).toBe(66780);
    expectAttributes(summary.attributes, {
      aero: 90.8,
      lightweight: 88.4,
      stiffness: 97.6,
      handling: 95.6,
      comfort: 82.8
    });
  });
});

describe('store state and paint', () => {
  it('ignores invalid ids without changing state or notifying listeners', () => {
    const store = createStore();
    const listener = vi.fn();
    store.subscribe(listener);
    const before = store.getState();
    store.setFrame('missing-frame');
    store.setWheel('front', 'missing-wheel');
    store.setWheel('rear', 'missing-wheel');
    store.setGroupSet('missing-groupset');
    expect(store.getState()).toEqual(before);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('merges paint patches, swaps primary/secondary and resets correctly', () => {
    const store = createStore();
    store.setPaint({ primary: '#123456', finish: 'matte', gradient: 70 });
    expect(store.getState().paint).toEqual({
      ...DEFAULT_PAINT,
      primary: '#123456',
      finish: 'matte',
      gradient: 70
    });

    store.swapPrimarySecondary();
    expect(store.getState().paint.primary).toBe(DEFAULT_PAINT.secondary);
    expect(store.getState().paint.secondary).toBe('#123456');

    store.setFrame('logan-aethos');
    store.resetPaint();
    expect(store.getState().paint).toEqual(DEFAULT_PAINT);
    expect(store.getState().frameId).toBe('logan-aethos');

    store.resetBuild();
    expect(store.getState()).toEqual(DEFAULT_BUILD);
  });

  it('pushes immediately on subscribe, only on effective changes, and stops after unsubscribe', () => {
    const store = createStore();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenLastCalledWith(store.getState());

    const emitted = listener.mock.calls[0][0];
    emitted.paint.primary = '#000000';
    expect(store.getState().paint.primary).toBe(DEFAULT_PAINT.primary);

    store.setFrame('logan-aethos');
    expect(listener).toHaveBeenCalledTimes(2);
    store.setFrame('logan-aethos');
    store.setPaint({});
    expect(listener).toHaveBeenCalledTimes(2);
    store.setPaint({ primary: '#ffffff' });
    expect(listener).toHaveBeenCalledTimes(3);

    unsubscribe();
    store.setFrame('logan-roubaix');
    expect(listener).toHaveBeenCalledTimes(3);
  });
});

describe('saved builds', () => {
  it('saves, loads and deletes builds in memory without localStorage', () => {
    const store = createStore();
    store.setFrame('logan-aethos');
    store.setPaint({ primary: '#abcdef' });
    const saved = store.saveBuild();
    expect(saved.name).toBe('方案 1');
    expect(saved.state).toEqual(store.getState());

    store.setFrame('logan-roubaix');
    expect(store.loadBuild(saved.id)).toBe(true);
    expect(store.getState()).toEqual(saved.state);
    expect(store.loadBuild('missing-id')).toBe(false);
    expect(store.getState()).toEqual(saved.state);

    const custom = store.saveBuild('自定义方案');
    expect(custom.name).toBe('自定义方案');
    expect(store.getSavedBuilds()).toHaveLength(2);
    store.deleteBuild(saved.id);
    expect(store.getSavedBuilds()).toHaveLength(1);
    expect(store.loadBuild(saved.id)).toBe(false);
    expect(() => store.deleteBuild('missing-id')).not.toThrow();
  });

  it('deep-copies saved builds and loaded state', () => {
    const store = createStore();
    store.setPaint({ primary: '#123456' });
    const original = store.getState();
    const saved = store.saveBuild();

    saved.state.frameId = 'tampered';
    saved.state.paint.primary = '#000000';
    expect(store.getSavedBuilds()[0].state).toEqual(original);

    const listed = store.getSavedBuilds()[0];
    listed.state.paint.secondary = '#ffffff';
    expect(store.loadBuild(saved.id)).toBe(true);
    expect(store.getState()).toEqual(original);

    const loaded = store.getState();
    loaded.paint.primary = '#ffffff';
    expect(store.getState().paint.primary).toBe(original.paint.primary);
  });

  it('persists through localStorage across store instances', () => {
    const storage = fakeStorage();
    vi.stubGlobal('localStorage', storage);
    const first = createStore();
    first.setFrame('logan-aethos');
    const saved = first.saveBuild('持久化方案');
    expect(storage.setItem).toHaveBeenCalledWith(STORAGE_KEY, JSON.stringify([saved]));

    const second = createStore();
    expect(second.getSavedBuilds()).toEqual([saved]);
    expect(second.loadBuild(saved.id)).toBe(true);
    expect(second.getState().frameId).toBe('logan-aethos');

    second.deleteBuild(saved.id);
    const third = createStore();
    expect(third.getSavedBuilds()).toEqual([]);
  });

  it('tolerates malformed storage and still supports in-memory saves', () => {
    const malformed = ['{', 'null', '{}', '[null]', '[{"id":"bad","state":{}}]'];
    for (const raw of malformed) {
      vi.stubGlobal('localStorage', fakeStorage(raw));
      const store = createStore();
      expect(store.getSavedBuilds()).toEqual([]);
      const saved = store.saveBuild();
      expect(store.loadBuild(saved.id)).toBe(true);
    }
  });

  it('does not throw when storage access or writes fail', () => {
    vi.stubGlobal('localStorage', {
      getItem: vi.fn(() => {
        throw new Error('storage denied');
      }),
      setItem: vi.fn(() => {
        throw new Error('quota exceeded');
      })
    });
    const store = createStore();
    expect(store.getSavedBuilds()).toEqual([]);
    const saved = store.saveBuild();
    expect(store.getSavedBuilds()).toHaveLength(1);
    expect(store.loadBuild(saved.id)).toBe(true);
  });
});
