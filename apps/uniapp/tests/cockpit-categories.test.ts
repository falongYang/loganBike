// F-NEW-011 座舱配件（车把 / 码表 / 码表架）：数据表、默认未装、试装/保存/分享、旧 token 兼容。
import { afterEach, describe, expect, it } from 'vitest';
import {
  COMPUTERS,
  COMPUTER_SCREEN_LABELS,
  DEFAULT_BUILD,
  HANDLEBARS,
  HANDLEBAR_SHAPE_LABELS,
  MOUNTS,
  MOUNT_STYLE_LABELS,
  COCKPIT_ACCESSORY_LABELS,
  findComputer,
  findHandlebar,
  findMount,
  isKnownAccessoryId
} from '../src/lib/catalog';
import {
  buildShareHash,
  decodeBuildState,
  encodeBuildState,
  parseShareHash
} from '../src/lib/share';
import { STORAGE_KEY, computeSummary, createStore } from '../src/lib/store';
import type { BuildState, SavedBuild } from '../src/lib/types';

/** 与 encodeBuildState 相同的编码规则（不依赖被测实现），用于手工构造旧版 token。 */
function encodeRaw(payload: Record<string, unknown>): string {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeRaw(token: string): Record<string, unknown> {
  const b64 = token.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
}

/** 旧版分享 payload（无 hb/cp/mt）。 */
function legacyPayload(overrides: Partial<Record<string, unknown>> = {}): Record<string, unknown> {
  return {
    v: 1,
    f: DEFAULT_BUILD.frameId,
    g: DEFAULT_BUILD.groupsetId,
    wf: DEFAULT_BUILD.frontWheelId,
    wr: DEFAULT_BUILD.rearWheelId,
    p: DEFAULT_BUILD.paint,
    ...overrides
  };
}

/** 分享编码会把颜色 hex 归一为小写，这里给出与解码结果同口径的规范默认状态。 */
function canonicalDefault(): BuildState {
  const p = DEFAULT_BUILD.paint;
  return {
    ...DEFAULT_BUILD,
    paint: { ...p, primary: p.primary.toLowerCase(), secondary: p.secondary.toLowerCase(), accent: p.accent.toLowerCase(), logo: p.logo.toLowerCase() }
  };
}

function withAccessories(): BuildState {
  return {
    ...canonicalDefault(),
    handlebarId: 'aero',
    computerId: 'gps-pro',
    mountId: 'out-front'
  };
}

const originalStorageDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

function installMemoryStorage(seed: Record<string, string> = {}): Record<string, string> {
  const data: Record<string, string> = { ...seed };
  const storage = {
    getItem: (key: string) => (key in data ? data[key] : null),
    setItem: (key: string, value: string) => {
      data[key] = String(value);
    },
    removeItem: (key: string) => {
      delete data[key];
    },
    clear: () => {
      for (const key of Object.keys(data)) delete data[key];
    },
    key: (index: number) => Object.keys(data)[index] ?? null,
    get length() {
      return Object.keys(data).length;
    }
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: storage,
    configurable: true,
    writable: true
  });
  return data;
}

afterEach(() => {
  if (originalStorageDescriptor) {
    Object.defineProperty(globalThis, 'localStorage', originalStorageDescriptor);
  } else {
    delete (globalThis as { localStorage?: unknown }).localStorage;
  }
});

describe('F-NEW-011 座舱配件目录数据', () => {
  it('三类各 ≥2 款，id 唯一且规格字段有效', () => {
    expect(HANDLEBARS.length).toBeGreaterThanOrEqual(2);
    expect(COMPUTERS.length).toBeGreaterThanOrEqual(2);
    expect(MOUNTS.length).toBeGreaterThanOrEqual(2);
    for (const list of [HANDLEBARS, COMPUTERS, MOUNTS]) {
      const ids = list.map((item) => item.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const item of list) {
        expect(item.id.length).toBeGreaterThan(0);
        expect(item.name.length).toBeGreaterThan(0);
        expect(item.weight).toBeGreaterThan(0);
        expect(item.price).toBeGreaterThan(0);
        expect(typeof item.note).toBe('string');
      }
    }
    for (const bar of HANDLEBARS) {
      expect(HANDLEBAR_SHAPE_LABELS[bar.shape]).toBeTruthy();
      expect(bar.width).toBeGreaterThan(0);
      expect(bar.reach).toBeGreaterThan(0);
      expect(bar.drop).toBeGreaterThan(0);
    }
    for (const computer of COMPUTERS) {
      expect(COMPUTER_SCREEN_LABELS[computer.screen]).toBeTruthy();
      expect(computer.screenSize).toBeGreaterThan(0);
      expect(computer.batteryHours).toBeGreaterThan(0);
    }
    for (const mount of MOUNTS) {
      expect(MOUNT_STYLE_LABELS[mount.style]).toBeTruthy();
      expect(mount.length).toBeGreaterThan(0);
    }
    expect(COCKPIT_ACCESSORY_LABELS.handlebar).toBe('车把');
    expect(COCKPIT_ACCESSORY_LABELS.computer).toBe('码表');
    expect(COCKPIT_ACCESSORY_LABELS.mount).toBe('码表架');
  });

  it('目录内 id 可查；未知 id / 空值返回 undefined 且校验为 false', () => {
    expect(findHandlebar('compact')?.id).toBe('compact');
    expect(findHandlebar('aero')?.shape).toBe('aero');
    expect(findComputer('basic')?.screen).toBe('mono');
    expect(findComputer('gps-pro')?.screen).toBe('gps-color');
    expect(findMount('out-front')?.style).toBe('out-front');
    expect(findMount('stem-mount')?.style).toBe('stem-mount');
    expect(findHandlebar(undefined)).toBeUndefined();
    expect(findComputer(null)).toBeUndefined();
    expect(findMount('')).toBeUndefined();
    expect(findHandlebar('nope')).toBeUndefined();
    expect(isKnownAccessoryId('handlebar', 'aero')).toBe(true);
    expect(isKnownAccessoryId('handlebar', 'gps-pro')).toBe(false);
    expect(isKnownAccessoryId('computer', 'gps-pro')).toBe(true);
    expect(isKnownAccessoryId('mount', 'out-front')).toBe(true);
    expect(isKnownAccessoryId('mount', null)).toBe(false);
  });

  it('不改动现有 FRAMES/WHEELSETS/GROUPSETS 默认装配', () => {
    expect(DEFAULT_BUILD.frameId).toBe('logan-tarmac-sl8');
    expect(DEFAULT_BUILD.frontWheelId).toBe('roval-rapide-clx-ii');
    expect(DEFAULT_BUILD.rearWheelId).toBe('roval-rapide-clx-ii');
    expect(DEFAULT_BUILD.groupsetId).toBe('dura-ace-di2');
  });
});

describe('F-NEW-011 默认未装与试装 store', () => {
  it('DEFAULT_BUILD 与新建 store 默认三类均为未装（无字段）', () => {
    expect(DEFAULT_BUILD.handlebarId).toBeUndefined();
    expect(DEFAULT_BUILD.computerId).toBeUndefined();
    expect(DEFAULT_BUILD.mountId).toBeUndefined();
    const store = createStore();
    const state = store.getState();
    expect(state.handlebarId).toBeUndefined();
    expect(state.computerId).toBeUndefined();
    expect(state.mountId).toBeUndefined();
    expect('handlebarId' in state).toBe(false);
    expect('computerId' in state).toBe(false);
    expect('mountId' in state).toBe(false);
  });

  it('setAccessory 三类可切换、可清空为未装、重复设置不重复通知、无效 id 忽略', () => {
    const store = createStore();
    const seen: BuildState[] = [];
    store.subscribe((next) => seen.push(next));
    expect(seen.length).toBe(1); // subscribe 立即回调一次

    store.setAccessory('handlebar', 'aero');
    store.setAccessory('computer', 'gps-pro');
    store.setAccessory('mount', 'out-front');
    expect(seen.length).toBe(4);
    expect(store.getState().handlebarId).toBe('aero');
    expect(store.getState().computerId).toBe('gps-pro');
    expect(store.getState().mountId).toBe('out-front');

    // 同值重复设置：statesEqual 判定无变化，不通知
    store.setAccessory('handlebar', 'aero');
    expect(seen.length).toBe(4);

    // 无效类别 / 无效 id：忽略
    store.setAccessory('handlebar' as never, 'aero');
    store.setAccessory('computer', 'does-not-exist');
    store.setAccessory('handlebar', 'gps-pro'); // 跨类 id 不是车把
    expect(seen.length).toBe(4);
    expect(store.getState().handlebarId).toBe('aero');
    expect(store.getState().computerId).toBe('gps-pro');

    // 换款
    store.setAccessory('handlebar', 'compact');
    store.setAccessory('computer', 'basic');
    store.setAccessory('mount', 'stem-mount');
    expect(seen.length).toBe(7);
    expect(store.getState().handlebarId).toBe('compact');
    expect(store.getState().computerId).toBe('basic');
    expect(store.getState().mountId).toBe('stem-mount');

    // 清空 = 未装：移除键
    store.setAccessory('handlebar', null);
    store.setAccessory('computer', null);
    store.setAccessory('mount', null);
    expect(seen.length).toBe(10);
    expect('handlebarId' in store.getState()).toBe(false);
    expect('computerId' in store.getState()).toBe(false);
    expect('mountId' in store.getState()).toBe(false);
    // 再次清空：无变化不通知
    store.setAccessory('handlebar', null);
    expect(seen.length).toBe(10);
  });

  it('配件不参与属性/重量/价格公式：computeSummary 与未装时完全一致', () => {
    const plain = createStore().getState();
    const withAcc = createStore().getState();
    const store = createStore();
    store.setAccessory('handlebar', 'aero');
    store.setAccessory('computer', 'gps-pro');
    store.setAccessory('mount', 'out-front');
    expect(withAcc).toBeTruthy();
    expect(computeSummary(store.getState())).toEqual(computeSummary(plain));
    expect(computeSummary(store.getState()).attributes).toEqual(computeSummary(plain).attributes);
    expect(computeSummary(store.getState()).weight).toBe(computeSummary(plain).weight);
    expect(computeSummary(store.getState()).price).toBe(computeSummary(plain).price);
  });

  it('保存 / 加载 / 重置：配件随 BuildState 存取，SavedBuild 形状不变', () => {
    installMemoryStorage();
    const store = createStore();
    store.setAccessory('handlebar', 'compact');
    store.setAccessory('computer', 'basic');
    store.setAccessory('mount', 'stem-mount');
    const saved = store.saveBuild('配件方案');
    expect(Object.keys(saved).sort()).toEqual(['id', 'name', 'savedAt', 'state']);
    expect(saved.state.handlebarId).toBe('compact');
    expect(saved.state.computerId).toBe('basic');
    expect(saved.state.mountId).toBe('stem-mount');

    // 改走另一套配件后加载存档，应恢复存档里的配件
    store.setAccessory('handlebar', 'aero');
    store.setAccessory('computer', 'gps-pro');
    store.setAccessory('mount', 'out-front');
    expect(store.loadBuild(saved.id)).toBe(true);
    expect(store.getState().handlebarId).toBe('compact');
    expect(store.getState().computerId).toBe('basic');
    expect(store.getState().mountId).toBe('stem-mount');

    // 重置回默认：三类回到未装
    store.resetBuild();
    expect('handlebarId' in store.getState()).toBe(false);
    expect('computerId' in store.getState()).toBe(false);
    expect('mountId' in store.getState()).toBe(false);
  });

  it('持久化：含配件的存档可重新载入；旧存档（无配件字段 / null）载入为未装；损坏配件 id 的存档被过滤', () => {
    const good: SavedBuild = {
      id: 'saved-new',
      name: '带配件',
      savedAt: 1700000000000,
      state: withAccessories()
    };
    const legacyState: BuildState = { ...DEFAULT_BUILD, paint: { ...DEFAULT_BUILD.paint } };
    const legacy: SavedBuild = { id: 'saved-legacy', name: '旧版', savedAt: 1699999999000, state: legacyState };
    const nullState = { ...legacyState, handlebarId: null } as unknown as BuildState;
    const withNull: SavedBuild = { id: 'saved-null', name: 'null 视为未装', savedAt: 1699999998000, state: nullState };
    const broken = {
      id: 'saved-broken',
      name: '坏配件',
      savedAt: 1699999997000,
      state: { ...legacyState, handlebarId: 'ghost-bar' }
    } as unknown as SavedBuild;
    installMemoryStorage({ [STORAGE_KEY]: JSON.stringify([good, legacy, withNull, broken]) });

    const store = createStore();
    const builds = store.getSavedBuilds();
    expect(builds.map((item) => item.id)).toEqual(['saved-new', 'saved-legacy', 'saved-null']);
    const restored = builds.find((item) => item.id === 'saved-new')!;
    expect(restored.state.handlebarId).toBe('aero');
    expect(restored.state.computerId).toBe('gps-pro');
    expect(restored.state.mountId).toBe('out-front');
    const legacyRestored = builds.find((item) => item.id === 'saved-legacy')!;
    expect(legacyRestored.state.handlebarId).toBeUndefined();
    expect(legacyRestored.state.computerId).toBeUndefined();
    expect(legacyRestored.state.mountId).toBeUndefined();
    const nullRestored = builds.find((item) => item.id === 'saved-null')!;
    expect(nullRestored.state.handlebarId ?? null).toBeNull();

    expect(store.loadBuild('saved-new')).toBe(true);
    expect(store.getState()).toEqual(good.state);
    expect(store.loadBuild('saved-legacy')).toBe(true);
    expect('handlebarId' in store.getState()).toBe(false);
    expect(store.loadBuild('saved-broken')).toBe(false);
  });
});

describe('F-NEW-011 分享编码：配件往返与旧 token 兼容', () => {
  it('三类齐全：encode → decode 往返一致，payload 带 hb/cp/mt', () => {
    const state = withAccessories();
    const token = encodeBuildState(state);
    expect(token).not.toMatch(/[+/=]/);
    const payload = decodeRaw(token);
    expect(payload.hb).toBe('aero');
    expect(payload.cp).toBe('gps-pro');
    expect(payload.mt).toBe('out-front');
    expect(payload.v).toBe(1);
    expect(decodeBuildState(token)).toEqual(state);
  });

  it('只装部分配件：未装类别不写字段，解码后为未装', () => {
    const state: BuildState = { ...canonicalDefault(), computerId: 'basic' };
    const token = encodeBuildState(state);
    const payload = decodeRaw(token);
    expect('hb' in payload).toBe(false);
    expect('mt' in payload).toBe(false);
    expect(payload.cp).toBe('basic');
    const decoded = decodeBuildState(token)!;
    expect(decoded).toEqual(state);
    expect('handlebarId' in decoded).toBe(false);
    expect('mountId' in decoded).toBe(false);
  });

  it('未装状态编码与原格式一致：不带任何配件字段，可被往返解码', () => {
    const token = encodeBuildState(DEFAULT_BUILD);
    const payload = decodeRaw(token);
    expect(Object.keys(payload).sort()).toEqual(['f', 'g', 'p', 'v', 'wf', 'wr']);
    expect(decodeBuildState(token)).toEqual(canonicalDefault());
  });

  it('旧 token（不含新字段）解码为未装，其余字段不变', () => {
    const oldToken = encodeRaw(legacyPayload());
    const decoded = decodeBuildState(oldToken)!;
    expect(decoded).not.toBeNull();
    expect(decoded.frameId).toBe(DEFAULT_BUILD.frameId);
    expect(decoded.groupsetId).toBe(DEFAULT_BUILD.groupsetId);
    expect(decoded.frontWheelId).toBe(DEFAULT_BUILD.frontWheelId);
    expect(decoded.rearWheelId).toBe(DEFAULT_BUILD.rearWheelId);
    expect(decoded.paint).toEqual(canonicalDefault().paint);
    expect('handlebarId' in decoded).toBe(false);
    expect('computerId' in decoded).toBe(false);
    expect('mountId' in decoded).toBe(false);
    expect(decoded).toEqual(canonicalDefault());

    // 带自定义配色的旧 token 同样兼容
    const customPaint = {
      ...canonicalDefault().paint,
      primary: '#3366cc',
      material: 'chameleon' as const,
      splitMode: 'dual' as const
    };
    const customToken = encodeRaw(legacyPayload({ f: 'logan-aero-race', wf: 'enve-4-5', wr: 'enve-4-5', p: customPaint }));
    const customDecoded = decodeBuildState(customToken)!;
    expect(customDecoded.frameId).toBe('logan-aero-race');
    expect(customDecoded.frontWheelId).toBe('enve-4-5');
    expect(customDecoded.paint.primary).toBe('#3366cc');
    expect(customDecoded.paint.material).toBe('chameleon');
    expect('handlebarId' in customDecoded).toBe(false);
  });

  it('新 token 里配件字段非法时按未装处理，其余字段与合法配件照常载入', () => {
    const token = encodeRaw(
      legacyPayload({
        hb: 'ghost-handlebar',
        cp: 123,
        mt: 'stem-mount'
      })
    );
    const decoded = decodeBuildState(token)!;
    expect(decoded).not.toBeNull();
    expect('handlebarId' in decoded).toBe(false);
    expect('computerId' in decoded).toBe(false);
    expect(decoded.mountId).toBe('stem-mount');
    expect(decoded.frameId).toBe(DEFAULT_BUILD.frameId);

    // 跨类 id（把码表 id 写进 hb）同样被拒
    const crossed = decodeBuildState(encodeRaw(legacyPayload({ hb: 'gps-pro' })))!;
    expect('handlebarId' in crossed).toBe(false);
    expect(crossed.frameId).toBe(DEFAULT_BUILD.frameId);
  });

  it('encodeBuildState 对 state 里非法配件 id 不写字段（按未装编码）', () => {
    const state = { ...DEFAULT_BUILD, handlebarId: 'ghost', computerId: 'gps-pro' } as BuildState;
    const payload = decodeRaw(encodeBuildState(state));
    expect('hb' in payload).toBe(false);
    expect(payload.cp).toBe('gps-pro');
  });

  it('分享链接 #b= 兼容：带配件的新链接与旧链接都能解析', () => {
    const state = withAccessories();
    const hash = buildShareHash(state);
    expect(hash.startsWith('#b=')).toBe(true);
    const parsed = parseShareHash(hash);
    expect(parsed.bike).toEqual(state);
    expect(parsed.hasAvatarSegment).toBe(false);

    const legacyHash = `#b=${encodeRaw(legacyPayload())}`;
    const legacyParsed = parseShareHash(legacyHash);
    expect(legacyParsed.bike).not.toBeNull();
    expect(legacyParsed.bike!.frameId).toBe(DEFAULT_BUILD.frameId);
    expect(legacyParsed.bike!.handlebarId).toBeUndefined();
    expect(legacyParsed.bike!.computerId).toBeUndefined();
    expect(legacyParsed.bike!.mountId).toBeUndefined();
    expect(legacyParsed.bike).toEqual(canonicalDefault());
  });

  it('既定兼容：encodeBuildState(DEFAULT_BUILD) 往返仍等价于 DEFAULT_BUILD', () => {
    const token = encodeBuildState(DEFAULT_BUILD);
    expect(decodeBuildState(token)).toEqual(canonicalDefault());
  });
});
