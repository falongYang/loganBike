// F-NEW-003 方案导出/导入 + F-NEW-009 分享链接粘贴导入 验收单测（vitest，纯逻辑）
// 运行：cd apps/uniapp && ../../node_modules/.bin/vitest run --config tests/vitest.config.ts tests/dataExport.test.ts
import { describe, expect, it } from 'vitest';
import {
  BUILD_EXPORT_KIND,
  BUILD_EXPORT_VERSION,
  SPEC_CARD_HEIGHT,
  SPEC_CARD_WIDTH,
  buildTextManifest,
  copyTextWithFallback,
  drawSpecCard,
  exportBuildJson,
  extractShareToken,
  formatExportPrice,
  normalizeExportHex,
  parseBuildExport,
  parseShareImport,
  validateBuildState
} from '../src/features/dataExport';
import { DEFAULT_BUILD, DEFAULT_PAINT, FRAMES, GROUPSETS, WHEELSETS } from '../src/lib/catalog';
import { computeSummary } from '../src/lib/store';
import { encodeBuildState, SHARE_HASH_PREFIX } from '../src/lib/share';
import type { BuildState } from '../src/lib/types';

function customBuild(): BuildState {
  const frame = FRAMES.find((item) => item.id !== DEFAULT_BUILD.frameId)!;
  const front = WHEELSETS.find((item) => item.id !== DEFAULT_BUILD.frontWheelId)!;
  const rear = WHEELSETS[WHEELSETS.length - 1];
  const groupset = GROUPSETS.find((item) => item.id !== DEFAULT_BUILD.groupsetId)!;
  return {
    frameId: frame.id,
    frontWheelId: front.id,
    rearWheelId: rear.id,
    groupsetId: groupset.id,
    paint: {
      ...DEFAULT_PAINT,
      primary: '#112233',
      secondary: '#445566',
      accent: '#778899',
      logo: '#aabbcc',
      material: 'crackle',
      finish: 'metallic',
      splitMode: 'dual',
      gradient: 35,
      split1: 40,
      split2: 60,
      angle1: 30,
      angle2: 120
    }
  };
}

function clone(state: BuildState): BuildState {
  return { ...state, paint: { ...state.paint } };
}

function encodePayload(payload: unknown): string {
  const json = JSON.stringify(payload);
  return Buffer.from(json, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function sharePayloadOf(state: BuildState): Record<string, unknown> {
  return {
    v: 1,
    f: state.frameId,
    g: state.groupsetId,
    wf: state.frontWheelId,
    wr: state.rearWheelId,
    p: { ...state.paint }
  };
}

describe('F-NEW-003 exportBuildJson / parseBuildExport 往返', () => {
  it('导出文件包含版本/元信息/summary/完整 state，再导入完整还原', () => {
    const state = customBuild();
    const summary = computeSummary(state);
    const exported = exportBuildJson({ state, name: '  我的爬坡车  ', savedAt: 1700000000000, exportedAt: 1700000001000 });
    const parsedRaw = JSON.parse(exported);
    expect(parsedRaw.kind).toBe(BUILD_EXPORT_KIND);
    expect(parsedRaw.version).toBe(BUILD_EXPORT_VERSION);
    expect(parsedRaw.name).toBe('我的爬坡车');
    expect(parsedRaw.savedAt).toBe(1700000000000);
    expect(parsedRaw.exportedAt).toBe(1700000001000);
    expect(parsedRaw.summary).toEqual(summary);
    expect(parsedRaw.state).toEqual(state);

    const result = parseBuildExport(exported);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state).toEqual(state);
    expect(result.state.paint).toEqual(state.paint);
    expect(result.name).toBe('我的爬坡车');
    expect(result.savedAt).toBe(1700000000000);
    expect(result.file.summary).toEqual(summary);
    // 导入结果与当前对象隔离（修改副本不影响解析结果）
    result.state.paint.primary = '#000000';
    expect(parsedRaw.state.paint.primary).toBe('#112233');
  });

  it('接受裸 BuildState 与 SavedBuild 形态；空名称回退「<车名> 定制方案」', () => {
    const state = customBuild();
    const bare = parseBuildExport(JSON.stringify(state));
    expect(bare.ok).toBe(true);
    if (bare.ok) {
      expect(bare.state).toEqual(state);
      const frame = FRAMES.find((item) => item.id === state.frameId)!;
      expect(bare.name).toBe(`${frame.name} 定制方案`);
      expect(bare.savedAt).toBeUndefined();
    }
    const saved = parseBuildExport(
      JSON.stringify({ id: 'build-1', name: '车库里的方案', savedAt: 123, state })
    );
    expect(saved.ok).toBe(true);
    if (saved.ok) {
      expect(saved.name).toBe('车库里的方案');
      expect(saved.savedAt).toBe(123);
      expect(saved.state).toEqual(state);
    }
  });

  it('颜色归一为小写 HEX；未改动时 summary 与 store 口径一致', () => {
    const state = customBuild();
    const result = parseBuildExport(JSON.stringify({ state }));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.state.paint.primary).toBe('#112233');
      expect(result.file.summary).toEqual(computeSummary(result.state));
      expect(result.file.summary.weight).toBeCloseTo(computeSummary(state).weight, 10);
    }
  });

  it('非法 JSON / 空输入 / 截断 / 非对象返回行内错误', () => {
    const empty = parseBuildExport('   ');
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.error).toContain('请先粘贴');
    const bad = parseBuildExport('not-json');
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toContain('JSON 格式无效');
    const exported = exportBuildJson({ state: customBuild() });
    const truncated = parseBuildExport(exported.slice(0, exported.length - 25));
    expect(truncated.ok).toBe(false);
    if (!truncated.ok) expect(truncated.error).toContain('可能被截断');
    const arr = parseBuildExport('[]');
    expect(arr.ok).toBe(false);
    const nul = parseBuildExport('null');
    expect(nul.ok).toBe(false);
  });

  it('未知车架/轮组/套件 id 与缺失涂装被拒绝', () => {
    const state = customBuild();
    const badFrame = validateBuildState({ ...state, frameId: 'no-such-frame' });
    expect(badFrame.ok).toBe(false);
    if (!badFrame.ok) expect(badFrame.error).toContain('车架');
    const badFront = validateBuildState({ ...state, frontWheelId: 'no-such-wheel' });
    expect(badFront.ok).toBe(false);
    const badRear = validateBuildState({ ...state, rearWheelId: 'no-such-wheel' });
    expect(badRear.ok).toBe(false);
    const badGroup = validateBuildState({ ...state, groupsetId: 'no-such-group' });
    expect(badGroup.ok).toBe(false);
    const noPaint = validateBuildState({ ...state, paint: undefined });
    expect(noPaint.ok).toBe(false);
    const parsed = parseBuildExport(JSON.stringify({ state: { ...state, groupsetId: 'no-such-group' } }));
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.error).toContain('套件');
  });

  it('非法 HEX / 未知枚举 / 非法数值被拒绝', () => {
    const state = customBuild();
    for (const badHex of ['red', '#12345', '#gggggg', '#1234567', '']) {
      const v = validateBuildState({ ...state, paint: { ...state.paint, primary: badHex } });
      expect(v.ok).toBe(false);
      if (!v.ok) expect(v.error).toContain('HEX');
    }
    const badEnum = validateBuildState({ ...state, paint: { ...state.paint, material: 'glitter' } });
    expect(badEnum.ok).toBe(false);
    if (!badEnum.ok) expect(badEnum.error).toContain('未知枚举');
    const badFinish = validateBuildState({ ...state, paint: { ...state.paint, finish: 'chrome' } });
    expect(badFinish.ok).toBe(false);
    const badSplit = validateBuildState({ ...state, paint: { ...state.paint, splitMode: 'quad' } });
    expect(badSplit.ok).toBe(false);
    const badNumber = validateBuildState({ ...state, paint: { ...state.paint, gradient: null as unknown as number } });
    expect(badNumber.ok).toBe(false);
    if (!badNumber.ok) expect(badNumber.error).toContain('数值');
    const badAngle = validateBuildState({ ...state, paint: { ...state.paint, angle1: '45' as unknown as number } });
    expect(badAngle.ok).toBe(false);
    const strNum = parseBuildExport(JSON.stringify({ state: { ...state, paint: { ...state.paint, angle2: '90' } } }));
    expect(strNum.ok).toBe(false);
  });

  it('normalizeExportHex 规则与 lib/share.ts 一致', () => {
    expect(normalizeExportHex('#AABBCC')).toBe('#aabbcc');
    expect(normalizeExportHex('aabbcc')).toBe('#aabbcc');
    expect(normalizeExportHex(' #A1B2C3 ')).toBe('#a1b2c3');
    expect(normalizeExportHex('#12345')).toBeNull();
    expect(normalizeExportHex('red')).toBeNull();
    expect(normalizeExportHex('')).toBeNull();
    expect(normalizeExportHex(123)).toBeNull();
  });
});

describe('F-NEW-003 文本清单', () => {
  it('包含车名、四部件、重量、价格与五维，且与 computeSummary 一致', () => {
    const state = customBuild();
    const summary = computeSummary(state);
    const text = buildTextManifest({ name: ' 爬坡利器 ', state });
    expect(text).toContain('方案：爬坡利器');
    expect(text).toContain(`${summary.frame.brand} ${summary.frame.name}`);
    expect(text).toContain(summary.groupset.name);
    expect(text).toContain(`${summary.groupset.crank} / ${summary.groupset.cassette}`);
    expect(text).toContain(`${summary.frontWheel.brand} ${summary.frontWheel.model}`);
    expect(text).toContain(`${summary.rearWheel.brand} ${summary.rearWheel.model}`);
    expect(text).toContain(String(summary.frontWheel.depth));
    expect(text).toContain(String(summary.rearWheel.depth));
    expect(text).toContain(`整车重量：${summary.weight.toFixed(2)} kg`);
    expect(text).toContain(`参考总价：${formatExportPrice(summary.price)}`);
    expect(text).toContain('¥ ');
    for (const label of ['空气动力', '轻量化', '刚性', '操控', '舒适性']) {
      expect(text).toContain(label);
    }
    // 空车名回退默认方案名
    const unnamed = buildTextManifest({ name: '   ', state });
    expect(unnamed).toContain(`方案：${summary.frame.name} 定制方案`);
  });

  it('使用传入 summary 时与当前摘要一致', () => {
    const state = customBuild();
    const summary = computeSummary(state);
    const text = buildTextManifest({ name: 'A', state, summary });
    expect(text).toContain(summary.weight.toFixed(2));
  });
});

interface RecordedText {
  text: string;
  x: number;
  y: number;
  font: string;
}

function mockCanvasContext(): { ctx: CanvasRenderingContext2D; texts: RecordedText[]; fills: string[] } {
  const texts: RecordedText[] = [];
  const fills: string[] = [];
  let currentFont = '';
  const noop = () => undefined;
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    fillRect: () => noop(),
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    fill: function (this: { fillStyle: string }) {
      fills.push(String(this.fillStyle));
    },
    stroke: noop,
    save: noop,
    restore: noop,
    measureText: (text: string) => {
      const match = /(\d+)px/.exec(currentFont);
      const fontSize = match ? Number(match[1]) : 16;
      return { width: text.length * fontSize * 0.62 };
    },
    fillText: (text: string, x: number, y: number) => {
      texts.push({ text: String(text), x, y, font: currentFont });
    }
  } as unknown as CanvasRenderingContext2D;
  Object.defineProperty(ctx, 'font', {
    get: () => currentFont,
    set: (value: string) => {
      currentFont = String(value);
    }
  });
  return { ctx, texts, fills };
}

describe('F-NEW-003 规格卡 PNG 绘制（Canvas 2D）', () => {
  it('画布 1080×1440，含车名、四部件明细、重量、价格与 LOGAN 水印文字', () => {
    const state = customBuild();
    const summary = computeSummary(state);
    const { ctx, texts } = mockCanvasContext();
    drawSpecCard(ctx, { name: '爬坡利器 Pro', state, summary, savedAt: 1700000000000 });
    expect(SPEC_CARD_WIDTH).toBe(1080);
    expect(SPEC_CARD_HEIGHT).toBe(1440);
    const lines = texts.map((item) => item.text);
    expect(lines).toContain('爬坡利器 Pro');
    expect(lines.join('\n')).toContain('LOGAN');
    expect(lines.some((line) => line.includes('watermark'))).toBe(true);
    expect(lines).toContain('车架');
    expect(lines).toContain('套件');
    expect(lines).toContain('前轮');
    expect(lines).toContain('后轮');
    expect(lines.join('\n')).toContain(`${summary.frame.brand} ${summary.frame.name}`);
    expect(lines.join('\n')).toContain(summary.groupset.name);
    expect(lines.join('\n')).toContain(`${summary.frontWheel.brand} ${summary.frontWheel.model}`);
    expect(lines.join('\n')).toContain(`${summary.rearWheel.brand} ${summary.rearWheel.model}`);
    expect(lines).toContain(`${summary.weight.toFixed(2)} kg`);
    expect(lines).toContain(formatExportPrice(summary.price));
    // 五维标签 + 数值
    for (const label of ['空气动力', '轻量化', '刚性', '操控', '舒适性']) {
      expect(lines).toContain(label);
    }
    // 所有绘制文字有明确坐标，不越出画布左边界
    for (const item of texts) {
      expect(Number.isFinite(item.x)).toBe(true);
      expect(Number.isFinite(item.y)).toBe(true);
      expect(item.y).toBeGreaterThanOrEqual(0);
      expect(item.y).toBeLessThanOrEqual(SPEC_CARD_HEIGHT);
    }
  });

  it('超长车名被截断并带省略号，不溢出面板', () => {
    const state = DEFAULT_BUILD;
    const { ctx, texts } = mockCanvasContext();
    const longName = '超'.repeat(60);
    drawSpecCard(ctx, { name: longName, state });
    const nameLine = texts.find((item) => item.text.includes('超'));
    expect(nameLine).toBeDefined();
    expect(nameLine!.text.endsWith('…')).toBe(true);
    expect(nameLine!.text.length).toBeLessThan(longName.length);
  });
});

describe('F-NEW-009 parseShareImport 三形态与非法输入', () => {
  const state = customBuild();
  const token = encodeBuildState(state);

  it('完整 URL（含 #b=）/ #b= 片段 / 裸 token 三形态均可解析且状态一致', () => {
    const fullUrl = `https://loganbike.example/workshop?from=share#b=${token}`;
    const frag = `${SHARE_HASH_PREFIX}${token}`;
    expect(extractShareToken(fullUrl)).toBe(token);
    expect(extractShareToken(frag)).toBe(token);
    expect(extractShareToken(`  ${token}  `)).toBe(token);
    for (const raw of [fullUrl, frag, token, `${frag}&utm=1`, `\n${fullUrl}\n`]) {
      const result = parseShareImport(raw);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.state).toEqual(state);
        expect(result.token).toBe(token);
      }
    }
    // 默认 BuildState 往返
    const def = parseShareImport(encodeBuildState(DEFAULT_BUILD));
    expect(def.ok).toBe(true);
    if (def.ok) {
      expect(def.state.frameId).toBe(DEFAULT_BUILD.frameId);
      expect(def.state.paint.primary).toBe(DEFAULT_BUILD.paint.primary.toLowerCase());
      expect(def.state.paint.secondary).toBe(DEFAULT_BUILD.paint.secondary.toLowerCase());
      expect(def.state.paint.accent).toBe(DEFAULT_BUILD.paint.accent.toLowerCase());
      expect(def.state.paint.logo).toBe(DEFAULT_BUILD.paint.logo.toLowerCase());
      expect(validateBuildState(def.state).ok).toBe(true);
    }
  });

  it('空输入 / 非分享链接 / 缺少 #b= / 无效字符 返回行内错误', () => {
    const cases = ['', '   ', '随便一段文字', 'https://example.com/workshop', 'https://x/#b=', '#b=', '#b=@@@', 'abc$%^&*'];
    for (const raw of cases) {
      const result = parseShareImport(raw);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.length).toBeGreaterThan(0);
    }
    const empty = parseShareImport('');
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.error).toContain('请粘贴');
    const badFormat = parseShareImport('https://example.com/workshop');
    expect(badFormat.ok).toBe(false);
    if (!badFormat.ok) expect(badFormat.error).toContain('格式无效');
  });

  it('截断 token / 非 JSON token / 非法 base64 返回校验失败', () => {
    for (const bad of [token.slice(0, Math.max(1, token.length - 8)), 'YWJj', 'a', 'AAAA']) {
      const result = parseShareImport(bad);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toContain('校验失败');
    }
    const truncatedUrl = parseShareImport(`https://loganbike.example/workshop#b=${token.slice(0, token.length - 6)}`);
    expect(truncatedUrl.ok).toBe(false);
  });

  it('payload 内非法 HEX / 未知枚举被拒绝', () => {
    const badHexPayload = sharePayloadOf(state);
    (badHexPayload.p as Record<string, unknown>).primary = '#12345';
    const badHex = parseShareImport(encodePayload(badHexPayload));
    expect(badHex.ok).toBe(false);
    if (!badHex.ok) expect(badHex.error).toContain('校验失败');

    const badMaterial = sharePayloadOf(state);
    (badMaterial.p as Record<string, unknown>).material = 'glitter';
    expect(parseShareImport(encodePayload(badMaterial)).ok).toBe(false);

    const badFinish = sharePayloadOf(state);
    (badFinish.p as Record<string, unknown>).finish = 'chrome';
    expect(parseShareImport(encodePayload(badFinish)).ok).toBe(false);

    const badZone = sharePayloadOf(state);
    (badZone.p as Record<string, unknown>).activeZone = 'body';
    expect(parseShareImport(encodePayload(badZone)).ok).toBe(false);

    const badNumber = sharePayloadOf(state);
    (badNumber.p as Record<string, unknown>).gradient = '20';
    expect(parseShareImport(encodePayload(badNumber)).ok).toBe(false);

    // v 字段与 lib/share.ts 行为一致：仅作信息位，不参与校验（解码以字段类型/枚举/HEX 为准）
    const otherVersion = { ...sharePayloadOf(state), v: 99 };
    const tolerated = parseShareImport(encodePayload(otherVersion));
    expect(tolerated.ok).toBe(true);
    if (tolerated.ok) expect(tolerated.state).toEqual(state);
  });

  it('目录中未知部件 id 按 decode 结果回退默认部件（与 F-DATA-002 一致）', () => {
    const payload = sharePayloadOf(state);
    payload.f = 'unknown-frame';
    payload.g = 'unknown-groupset';
    payload.wf = 'unknown-wheel';
    payload.wr = 'unknown-wheel';
    const result = parseShareImport(encodePayload(payload));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.state.frameId).toBe(DEFAULT_BUILD.frameId);
      expect(result.state.groupsetId).toBe(DEFAULT_BUILD.groupsetId);
      expect(result.state.frontWheelId).toBe(DEFAULT_BUILD.frontWheelId);
      expect(result.state.rearWheelId).toBe(DEFAULT_BUILD.rearWheelId);
      // 涂装保持原样
      expect(result.state.paint).toEqual(state.paint);
    }
  });

  it('share.ts encodeBuildState 与 parseShareImport 互通（小写 hex 归一）', () => {
    const upper = clone(state);
    upper.paint.primary = '#AABBCC';
    const encoded = encodeBuildState(upper);
    const result = parseShareImport(`${SHARE_HASH_PREFIX}${encoded}`);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.state.paint.primary).toBe('#aabbcc');
      expect(result.state.frameId).toBe(state.frameId);
    }
  });
});

describe('剪贴板回退（node 无 DOM 时安全返回 false）', () => {
  it('copyTextWithFallback 不抛错，无可用剪贴板时返回 false', async () => {
    await expect(copyTextWithFallback('hello')).resolves.toBe(false);
  });
});
