// F-NEW-010 车库管理增强 验收单测（vitest，纯逻辑 + fake Storage）
// 运行：cd apps/uniapp && ../../node_modules/.bin/vitest run --config tests/vitest.config.ts tests/garageExtras.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ALL_FRAMES_FILTER,
  GARAGE_NAME_MAX,
  GARAGE_SORT_OPTIONS,
  GARAGE_STORAGE_KEY,
  availableGarageFrames,
  clearGarageRenameOverlay,
  filterSavedBuilds,
  garageFrameLabel,
  getGarageBuilds,
  getGarageRenameOverlay,
  installGarageEnhancements,
  isGarageEnhanced,
  isGarageSortMode,
  parseGarageJson,
  readGarage,
  renameGarageBuild,
  renameSavedBuilds,
  sortSavedBuilds,
  trimBuildName,
  writeGarage
} from '../src/features/garageExtras';
import { DEFAULT_BUILD, FRAMES, GROUPSETS, WHEELSETS } from '../src/lib/catalog';
import { createStore } from '../src/lib/store';
import type { BuildState, SavedBuild } from '../src/lib/types';

class FakeStorage {
  private data = new Map<string, string>();
  throwOnSet = false;

  getItem(key: string): string | null {
    const value = this.data.get(key);
    return value === undefined ? null : value;
  }

  setItem(key: string, value: string): void {
    if (this.throwOnSet) throw new Error('quota exceeded');
    this.data.set(key, String(value));
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }

  clear(): void {
    this.data.clear();
  }

  raw(key: string): string | null {
    return this.getItem(key);
  }
}

function makeState(patch: Partial<BuildState> = {}): BuildState {
  return { ...DEFAULT_BUILD, paint: { ...DEFAULT_BUILD.paint }, ...patch };
}

function saved(id: string, name: string, savedAt: number, state: BuildState = makeState()): SavedBuild {
  return { id, name, savedAt, state };
}

const OTHER_FRAME = FRAMES.find((item) => item.id !== DEFAULT_BUILD.frameId)!.id;
const OTHER_GROUP = GROUPSETS.find((item) => item.id !== DEFAULT_BUILD.groupsetId)!.id;
const OTHER_WHEEL = WHEELSETS.find((item) => item.id !== DEFAULT_BUILD.frontWheelId)!.id;

beforeEach(() => {
  clearGarageRenameOverlay();
});

afterEach(() => {
  clearGarageRenameOverlay();
  vi.unstubAllGlobals();
});

describe('解析容错 / 校验（与 store 读回口径一致）', () => {
  it('损坏 JSON / 非数组 / 空值返回 [] 且不抛错', () => {
    expect(parseGarageJson(null)).toEqual([]);
    expect(parseGarageJson(undefined)).toEqual([]);
    expect(parseGarageJson('')).toEqual([]);
    expect(parseGarageJson('   ')).toEqual([]);
    expect(parseGarageJson('[{"id":')).toEqual([]);
    expect(parseGarageJson('not-json')).toEqual([]);
    expect(parseGarageJson('{"a":1}')).toEqual([]);
    expect(parseGarageJson('null')).toEqual([]);
    expect(parseGarageJson('42')).toEqual([]);
  });

  it('逐项过滤非法条目，保留合法条目并深拷贝', () => {
    const valid = saved('b1', '方案一', 1000, makeState({ frameId: OTHER_FRAME }));
    const raw = JSON.stringify([
      valid,
      { id: '', name: 'x', savedAt: 1, state: makeState() },
      { id: 'b2', name: 'x', savedAt: 'bad', state: makeState() },
      { id: 'b3', name: 'x', savedAt: 2, state: { ...makeState(), frameId: 'unknown-frame' } },
      { id: 'b4', name: 'x', savedAt: 2, state: { ...makeState(), paint: { ...DEFAULT_BUILD.paint, material: 'glitter' } } },
      { id: 'b5', name: 'x', savedAt: 2, state: { ...makeState(), paint: { ...DEFAULT_BUILD.paint, primary: 123 } } },
      null,
      'text'
    ]);
    const parsed = parseGarageJson(raw);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toEqual(valid);
    parsed[0].state.paint.primary = '#000000';
    expect(DEFAULT_BUILD.paint.primary).not.toBe('#000000');
    expect(JSON.parse(raw)[0].state.paint.primary).toBe(DEFAULT_BUILD.paint.primary);
  });

  it('readGarage / writeGarage 读写 fake Storage 指定键，异常安全', () => {
    const storage = new FakeStorage();
    const list = [saved('a', 'A', 10, makeState({ frameId: OTHER_FRAME }))];
    expect(writeGarage(list, storage)).toBe(true);
    expect(readGarage(storage)).toEqual(list);
    expect(storage.raw(GARAGE_STORAGE_KEY)).not.toBeNull();
    expect(GARAGE_STORAGE_KEY).toBe('logan-cycling-builds-v1');

    storage.setItem(GARAGE_STORAGE_KEY, '{broken');
    expect(readGarage(storage)).toEqual([]);
    expect(readGarage(null)).toEqual([]);
    expect(writeGarage(list, null)).toBe(false);
    storage.throwOnSet = true;
    expect(writeGarage(list, storage)).toBe(false);
  });
});

describe('trimBuildName / renameSavedBuilds（重命名纯函数）', () => {
  it('trimBuildName 去首尾空白、截断 40 字，非字符串为空串', () => {
    expect(GARAGE_NAME_MAX).toBe(40);
    expect(trimBuildName('  爬坡车  ')).toBe('爬坡车');
    expect(trimBuildName(`  ${'名'.repeat(50)}  `)).toHaveLength(40);
    expect(trimBuildName('')).toBe('');
    expect(trimBuildName('    ')).toBe('');
    expect(trimBuildName(null)).toBe('');
    expect(trimBuildName(123)).toBe('');
  });

  it('renameSavedBuilds 不可变更新目标条目，其余条目与原始数组不变', () => {
    const storage = new FakeStorage();
    const list = [
      saved('a', '旧名', 100, makeState({ frameId: OTHER_FRAME })),
      saved('b', '另一个', 200, makeState({ groupsetId: OTHER_GROUP }))
    ];
    writeGarage(list, storage);
    const snapshot = JSON.stringify(list);
    const result = renameSavedBuilds(list, 'a', '  新名字  ');
    expect(result.renamed).toBe(true);
    expect(result.builds[0].name).toBe('新名字');
    expect(result.builds[1].name).toBe('另一个');
    // id / savedAt / state / 顺序保持
    expect(result.builds[0].id).toBe('a');
    expect(result.builds[0].savedAt).toBe(100);
    expect(result.builds[0].state).toEqual(list[0].state);
    expect(result.builds.map((item) => item.id)).toEqual(['a', 'b']);
    // 原始数组未被修改
    expect(JSON.stringify(list)).toBe(snapshot);
    // 返回副本与原始隔离
    result.builds[0].state.paint.primary = '#ffffff';
    expect(list[0].state.paint.primary).not.toBe('#ffffff');
  });

  it('空名 / 仅空白不修改；超长截断 40；同名 renamed=false；不存在 id 不改任何条目', () => {
    const list = [saved('a', '旧名', 100)];
    expect(renameSavedBuilds(list, 'a', '   ').renamed).toBe(false);
    expect(renameSavedBuilds(list, 'a', '   ').builds[0].name).toBe('旧名');
    expect(renameSavedBuilds(list, 'a', '旧名').renamed).toBe(false);
    const long = renameSavedBuilds(list, 'a', 'x'.repeat(55));
    expect(long.renamed).toBe(true);
    expect(long.builds[0].name).toBe('x'.repeat(40));
    const missing = renameSavedBuilds(list, 'no-such-id', '新名');
    expect(missing.renamed).toBe(false);
    expect(missing.builds[0].name).toBe('旧名');
  });
});

describe('sortSavedBuilds / filterSavedBuilds / availableGarageFrames', () => {
  const builds = [
    saved('b', 'Beta', 100, makeState({ frameId: DEFAULT_BUILD.frameId })),
    saved('a', 'alpha', 300, makeState({ frameId: OTHER_FRAME })),
    saved('c', 'Gamma', 200, makeState({ frameId: OTHER_FRAME }))
  ];

  it('GARAGE_SORT_OPTIONS 四种排序模式与 isGarageSortMode', () => {
    expect(GARAGE_SORT_OPTIONS.map((option) => option.value)).toEqual([
      'time-desc',
      'time-asc',
      'name-asc',
      'name-desc'
    ]);
    expect(GARAGE_SORT_OPTIONS.every((option) => option.label.length > 0)).toBe(true);
    expect(isGarageSortMode('time-desc')).toBe(true);
    expect(isGarageSortMode('name-asc')).toBe(true);
    expect(isGarageSortMode('random')).toBe(false);
    expect(isGarageSortMode(undefined)).toBe(false);
  });

  it('按时间新→旧 / 旧→新排序，同时间保持稳定（原顺序）', () => {
    expect(sortSavedBuilds(builds, 'time-desc').map((item) => item.id)).toEqual(['a', 'c', 'b']);
    expect(sortSavedBuilds(builds, 'time-asc').map((item) => item.id)).toEqual(['b', 'c', 'a']);
    const tied = [saved('t1', 'T1', 500), saved('t2', 'T2', 500)];
    expect(sortSavedBuilds(tied, 'time-desc').map((item) => item.id)).toEqual(['t1', 't2']);
    expect(sortSavedBuilds(tied, 'time-asc').map((item) => item.id)).toEqual(['t1', 't2']);
  });

  it('按名称 A→Z / Z→A（不区分大小写、数字自然序、平局按时间新→旧）', () => {
    expect(sortSavedBuilds(builds, 'name-asc').map((item) => item.id)).toEqual(['a', 'b', 'c']);
    expect(sortSavedBuilds(builds, 'name-desc').map((item) => item.id)).toEqual(['c', 'b', 'a']);
    const numeric = [saved('n10', '方案 10', 100), saved('n2', '方案 2', 200)];
    expect(sortSavedBuilds(numeric, 'name-asc').map((item) => item.id)).toEqual(['n2', 'n10']);
    const sameName = [saved('old', '同名', 100), saved('new', '同名', 300)];
    expect(sortSavedBuilds(sameName, 'name-asc').map((item) => item.id)).toEqual(['new', 'old']);
    expect(sortSavedBuilds(sameName, 'name-desc').map((item) => item.id)).toEqual(['new', 'old']);
  });

  it('排序返回副本、不修改原数组顺序与对象', () => {
    const orderBefore = builds.map((item) => item.id);
    const sorted = sortSavedBuilds(builds, 'time-desc');
    expect(builds.map((item) => item.id)).toEqual(orderBefore);
    sorted[0].name = '被改';
    expect(builds[1].name).toBe('alpha');
    sorted[0].state.paint.primary = '#000000';
    expect(builds[1].state.paint.primary).not.toBe('#000000');
  });

  it('按车架筛选；all / 空 返回全部副本；未知车架返回空', () => {
    expect(filterSavedBuilds(builds, OTHER_FRAME).map((item) => item.id)).toEqual(['a', 'c']);
    expect(filterSavedBuilds(builds, DEFAULT_BUILD.frameId).map((item) => item.id)).toEqual(['b']);
    expect(filterSavedBuilds(builds, ALL_FRAMES_FILTER).map((item) => item.id)).toEqual(['b', 'a', 'c']);
    expect(filterSavedBuilds(builds, '').map((item) => item.id)).toEqual(['b', 'a', 'c']);
    expect(filterSavedBuilds(builds, 'unknown-frame')).toEqual([]);
    const all = filterSavedBuilds(builds, ALL_FRAMES_FILTER);
    all[0].name = '被改';
    expect(builds[0].name).toBe('Beta');
  });

  it('筛选 + 排序组合结果正确（UI visibleGarage 口径）', () => {
    const visible = sortSavedBuilds(filterSavedBuilds(builds, OTHER_FRAME), 'name-desc');
    expect(visible.map((item) => item.id)).toEqual(['c', 'a']);
  });

  it('availableGarageFrames：全部车架 + 仅用到的车架（目录顺序）；garageFrameLabel 品牌+名', () => {
    const options = availableGarageFrames(builds);
    expect(options[0]).toEqual({ value: ALL_FRAMES_FILTER, label: '全部车架' });
    expect(options).toHaveLength(3);
    const usedIds = options.slice(1).map((option) => option.value).sort();
    expect(usedIds).toEqual([DEFAULT_BUILD.frameId, OTHER_FRAME].sort());
    // 目录顺序
    const catalogOrder = FRAMES.filter((frame) => usedIds.includes(frame.id)).map((frame) => frame.id);
    expect(options.slice(1).map((option) => option.value)).toEqual(catalogOrder);
    const frame = FRAMES.find((item) => item.id === OTHER_FRAME)!;
    expect(options.find((option) => option.value === OTHER_FRAME)!.label).toBe(`${frame.brand} ${frame.name}`);
    expect(garageFrameLabel(OTHER_FRAME)).toBe(`${frame.brand} ${frame.name}`);
    expect(garageFrameLabel('no-such-frame')).toBe('未知车架');
    expect(availableGarageFrames([])).toEqual([{ value: ALL_FRAMES_FILTER, label: '全部车架' }]);
  });
});

describe('持久化绕行：localStorage 副本重命名 + overlay 合并', () => {
  it('renameGarageBuild 写回 localStorage 副本（保持顺序 / id / savedAt / state），返回 persisted=true', () => {
    const storage = new FakeStorage();
    const list = [
      saved('a', '旧A', 100, makeState({ frameId: OTHER_FRAME })),
      saved('b', '旧B', 200, makeState({ groupsetId: OTHER_GROUP }))
    ];
    writeGarage(list, storage);
    const outcome = renameGarageBuild('b', '  新B  ', storage);
    expect(outcome).toEqual({ ok: true, persisted: true });
    const stored = readGarage(storage);
    expect(stored.map((item) => item.id)).toEqual(['a', 'b']);
    expect(stored[0].name).toBe('旧A');
    expect(stored[1].name).toBe('新B');
    expect(stored[1].savedAt).toBe(200);
    expect(stored[1].state).toEqual(list[1].state);
    expect(getGarageRenameOverlay().get('b')).toBe('新B');
  });

  it('空名被拒绝且不改存储；超长截断 40', () => {
    const storage = new FakeStorage();
    const list = [saved('a', '旧A', 100)];
    writeGarage(list, storage);
    const empty = renameGarageBuild('a', '   ', storage);
    expect(empty.ok).toBe(false);
    expect(empty.error).toBe('方案名称不能为空');
    expect(readGarage(storage)[0].name).toBe('旧A');
    const long = renameGarageBuild('a', 'z'.repeat(60), storage);
    expect(long.ok).toBe(true);
    expect(long.persisted).toBe(true);
    expect(readGarage(storage)[0].name).toBe('z'.repeat(40));
  });

  it('存储里不存在该 id 时仅本次会话 overlay 生效（persisted=false）', () => {
    const storage = new FakeStorage();
    const outcome = renameGarageBuild('ghost', '新名', storage);
    expect(outcome).toEqual({ ok: true, persisted: false });
    expect(getGarageRenameOverlay().get('ghost')).toBe('新名');
    expect(readGarage(storage)).toEqual([]);
  });

  it('存储为 null 或写入抛错/返回 false 时降级为会话 overlay（ok=true, persisted=false）', () => {
    expect(renameGarageBuild('a', '新名', null)).toEqual({ ok: true, persisted: false });
    expect(getGarageRenameOverlay().get('a')).toBe('新名');

    clearGarageRenameOverlay();
    const storage = new FakeStorage();
    writeGarage([saved('a', '旧名', 100)], storage);
    storage.throwOnSet = true;
    const outcome = renameGarageBuild('a', '新名2', storage);
    expect(outcome).toEqual({ ok: true, persisted: false });
    expect(getGarageRenameOverlay().get('a')).toBe('新名2');
    expect(readGarage(storage)[0].name).toBe('旧名');
  });

  it('getGarageBuilds 合并 overlay 到 store 列表副本，不修改 store 内存副本', () => {
    const store = createStore();
    const s1 = store.saveBuild('第一个');
    const s2 = store.saveBuild('第二个');
    const overlayStore = getGarageBuilds(store);
    expect(overlayStore.map((item) => item.id)).toEqual([s2.id, s1.id]);
    renameGarageBuild(s1.id, '改名后的第一个', null);
    const merged = getGarageBuilds(store);
    expect(merged.find((item) => item.id === s1.id)!.name).toBe('改名后的第一个');
    expect(merged.find((item) => item.id === s2.id)!.name).toBe('第二个');
    // store 自有的 getSavedBuilds 仍是旧名（未改 lib）
    expect(store.getSavedBuilds().find((item) => item.id === s1.id)!.name).toBe('第一个');
    // 返回副本隔离
    merged[0].name = '被改';
    expect(getGarageBuilds(store)[0].name).not.toBe('被改');
  });

  it('installGarageEnhancements：saveBuild 后 overlay 名不会被 store 的旧名覆盖；deleteBuild 清理 overlay', () => {
    const storage = new FakeStorage();
    const seed = saved('seed', '种子方案', 100, makeState({ frameId: OTHER_FRAME }));
    writeGarage([seed], storage);
    clearGarageRenameOverlay();
    vi.stubGlobal('localStorage', storage);
    try {
      const store = createStore();
      expect(store.getSavedBuilds().map((item) => item.id)).toEqual(['seed']);
      expect(isGarageEnhanced(store)).toBe(false);
      installGarageEnhancements(store);
      expect(isGarageEnhanced(store)).toBe(true);
      installGarageEnhancements(store); // 幂等

      const renamed = renameGarageBuild('seed', '种子方案·改');
      expect(renamed).toEqual({ ok: true, persisted: true });
      expect(readGarage(storage)[0].name).toBe('种子方案·改');
      expect(getGarageBuilds(store)[0].name).toBe('种子方案·改');

      // 新保存一个方案：store 用内存旧名重写存储，包装器再把 overlay 名回写
      const created = store.saveBuild('新方案');
      expect(getGarageBuilds(store).map((item) => item.name)).toEqual(['新方案', '种子方案·改']);
      const storedAfterSave = readGarage(storage);
      expect(storedAfterSave.map((item) => item.id)).toEqual([created.id, 'seed']);
      expect(storedAfterSave.find((item) => item.id === 'seed')!.name).toBe('种子方案·改');

      // 删除被重命名的条目：overlay 清理且存储/内存同步
      store.deleteBuild('seed');
      expect(getGarageRenameOverlay().has('seed')).toBe(false);
      expect(readGarage(storage).map((item) => item.id)).toEqual([created.id]);
      expect(getGarageBuilds(store).map((item) => item.id)).toEqual([created.id]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
