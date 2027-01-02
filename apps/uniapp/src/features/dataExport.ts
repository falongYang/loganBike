// F-NEW-003 方案导出 / 导入 + F-NEW-009 分享链接粘贴导入 —— 纯逻辑与 DOM 输出辅助
// 规格：docs/spec/功能细化清单.md L456-463（F-NEW-003）、L507-511（F-NEW-009）
// 导入校验与 lib/share.ts（F-DATA-002）同级：4 个部件 id 必须命中目录、涂装枚举/有限数/合法 HEX 全部合法才接受。
import { ATTRIBUTE_KEYS, ATTRIBUTE_LABELS, DEFAULT_BUILD, FRAMES, GROUPSETS, WHEELSETS } from '../lib/catalog';
import { SHARE_HASH_PREFIX, decodeBuildState } from '../lib/share';
import { computeSummary } from '../lib/store';
import type { AttributeKey, BuildState, BuildSummary, PaintConfig } from '../lib/types';

export const BUILD_EXPORT_VERSION = 1 as const;
export const BUILD_EXPORT_KIND = 'loganbike.build' as const;
export const BUILD_NAME_MAX = 40;

export interface BuildExportFile {
  kind: typeof BUILD_EXPORT_KIND;
  version: typeof BUILD_EXPORT_VERSION;
  exportedAt: number;
  name: string;
  savedAt?: number;
  summary: BuildSummary;
  state: BuildState;
}

export type BuildValidation = { ok: true; state: BuildState } | { ok: false; error: string };
export type BuildExportParseResult =
  | { ok: true; file: BuildExportFile; state: BuildState; name: string; savedAt?: number }
  | { ok: false; error: string };

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const PAINT_ZONES = ['primary', 'secondary', 'accent', 'logo'] as const;
const PAINT_MATERIALS = ['solid', 'crackle', 'chameleon'] as const;
const PAINT_FINISHES = ['gloss', 'pearl', 'metallic', 'matte'] as const;
const SPLIT_MODES = ['single', 'dual', 'triple'] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function cloneState(state: BuildState): BuildState {
  return { ...state, paint: { ...state.paint } };
}

/** 与 lib/share.ts 一致的 HEX 归一：允许带/不带 #，必须 6 位十六进制，输出小写 #rrggbb */
export function normalizeExportHex(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  return HEX_COLOR_RE.test(withHash) ? withHash.toLowerCase() : null;
}

function pickEnum<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

/** 校验并归一画布状态；任何非法字段都整体拒绝（F-DATA-002 同级校验 + F-DATA-001 目录校验） */
export function validateBuildState(value: unknown): BuildValidation {
  if (!isRecord(value)) return { ok: false, error: '方案数据不是对象' };
  const frameId = value.frameId;
  const frontWheelId = value.frontWheelId;
  const rearWheelId = value.rearWheelId;
  const groupsetId = value.groupsetId;
  if (typeof frameId !== 'string' || !FRAMES.some((item) => item.id === frameId)) {
    return { ok: false, error: '车架 ID 无效或不在目录中' };
  }
  if (typeof frontWheelId !== 'string' || !WHEELSETS.some((item) => item.id === frontWheelId)) {
    return { ok: false, error: '前轮 ID 无效或不在目录中' };
  }
  if (typeof rearWheelId !== 'string' || !WHEELSETS.some((item) => item.id === rearWheelId)) {
    return { ok: false, error: '后轮 ID 无效或不在目录中' };
  }
  if (typeof groupsetId !== 'string' || !GROUPSETS.some((item) => item.id === groupsetId)) {
    return { ok: false, error: '套件 ID 无效或不在目录中' };
  }
  const rawPaint = value.paint;
  if (!isRecord(rawPaint)) return { ok: false, error: '缺少涂装配置' };
  const primary = normalizeExportHex(rawPaint.primary);
  const secondary = normalizeExportHex(rawPaint.secondary);
  const accent = normalizeExportHex(rawPaint.accent);
  const logo = normalizeExportHex(rawPaint.logo);
  if (!primary || !secondary || !accent || !logo) {
    return { ok: false, error: '涂装颜色不是合法 HEX' };
  }
  const activeZone = pickEnum(rawPaint.activeZone, PAINT_ZONES);
  const material = pickEnum(rawPaint.material, PAINT_MATERIALS);
  const finish = pickEnum(rawPaint.finish, PAINT_FINISHES);
  const splitMode = pickEnum(rawPaint.splitMode, SPLIT_MODES);
  if (!activeZone || !material || !finish || !splitMode) {
    return { ok: false, error: '涂装参数包含未知枚举' };
  }
  const numericKeys = ['gradient', 'split1', 'split2', 'angle1', 'angle2'] as const;
  const numbers: Partial<Record<(typeof numericKeys)[number], number>> = {};
  for (const key of numericKeys) {
    const raw = rawPaint[key];
    if (typeof raw !== 'number' || !Number.isFinite(raw)) {
      return { ok: false, error: '涂装数值参数无效' };
    }
    numbers[key] = raw;
  }
  const paint: PaintConfig = {
    primary,
    secondary,
    accent,
    logo,
    activeZone,
    material,
    finish,
    splitMode,
    gradient: numbers.gradient as number,
    split1: numbers.split1 as number,
    split2: numbers.split2 as number,
    angle1: numbers.angle1 as number,
    angle2: numbers.angle2 as number
  };
  return {
    ok: true,
    state: { frameId, frontWheelId, rearWheelId, groupsetId, paint }
  };
}

function fallbackName(state: BuildState): string {
  const frame =
    FRAMES.find((item) => item.id === state.frameId) ??
    FRAMES.find((item) => item.id === DEFAULT_BUILD.frameId)!;
  return `${frame.name} 定制方案`;
}

/** 导出文件：完整 BuildState + 由 store 口径计算的 summary + savedAt/name/exportedAt 元信息 */
export function exportBuildJson(input: {
  state: BuildState;
  name?: string;
  savedAt?: number;
  exportedAt?: number;
}): string {
  const summary = computeSummary(input.state);
  const trimmed = (typeof input.name === 'string' ? input.name : '').trim().slice(0, BUILD_NAME_MAX);
  const file: BuildExportFile = {
    kind: BUILD_EXPORT_KIND,
    version: BUILD_EXPORT_VERSION,
    exportedAt: typeof input.exportedAt === 'number' && Number.isFinite(input.exportedAt) ? input.exportedAt : Date.now(),
    name: trimmed || fallbackName(input.state),
    ...(typeof input.savedAt === 'number' && Number.isFinite(input.savedAt) ? { savedAt: input.savedAt } : {}),
    summary,
    state: cloneState(input.state)
  };
  return JSON.stringify(file, null, 2);
}

/** 解析 JSON 文本：接受导出文件、SavedBuild 或裸 BuildState；非法时返回行内错误文案 */
export function parseBuildExport(text: string): BuildExportParseResult {
  const raw = (typeof text === 'string' ? text : '').trim();
  if (!raw) return { ok: false, error: '请先粘贴方案 JSON' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'JSON 格式无效，请检查内容是否完整（可能被截断）' };
  }
  if (!isRecord(parsed)) return { ok: false, error: 'JSON 格式无效：应为方案对象' };
  // 导出文件 / SavedBuild 带 state 字段；裸 BuildState 直接含 4 个部件 id
  const stateCandidate: unknown = 'state' in parsed ? parsed.state : parsed;
  const validation = validateBuildState(stateCandidate);
  if (!validation.ok) return { ok: false, error: validation.error };
  const name =
    typeof parsed.name === 'string' ? parsed.name.trim().slice(0, BUILD_NAME_MAX) : '';
  const savedAt =
    typeof parsed.savedAt === 'number' && Number.isFinite(parsed.savedAt) ? parsed.savedAt : undefined;
  const exportedAt =
    typeof parsed.exportedAt === 'number' && Number.isFinite(parsed.exportedAt)
      ? parsed.exportedAt
      : Date.now();
  const state = validation.state;
  const file: BuildExportFile = {
    kind: BUILD_EXPORT_KIND,
    version: BUILD_EXPORT_VERSION,
    exportedAt,
    name: name || fallbackName(state),
    ...(savedAt !== undefined ? { savedAt } : {}),
    summary: computeSummary(state),
    state: cloneState(state)
  };
  return { ok: true, file, state, name: file.name, savedAt };
}

export function formatExportNumber(value: number): string {
  return String(Number(value.toFixed(1)));
}

export function formatExportPrice(value: number): string {
  return `¥ ${value.toLocaleString('zh-CN')}`;
}

/** 文本清单：车名 + 四部件明细 + 重量 + 价格 + 五维（与当前 BuildState / BuildSummary 一致） */
export function buildTextManifest(input: {
  name: string;
  state: BuildState;
  summary?: BuildSummary;
}): string {
  const summary = input.summary ?? computeSummary(input.state);
  const name = (typeof input.name === 'string' ? input.name : '').trim().slice(0, BUILD_NAME_MAX) || fallbackName(input.state);
  const attributes = ATTRIBUTE_KEYS.map(
    (key: AttributeKey) => `${ATTRIBUTE_LABELS[key]} ${formatExportNumber(summary.attributes[key])}`
  ).join(' · ');
  return [
    'LOGAN BIKE 方案清单',
    `方案：${name}`,
    `车架：${summary.frame.brand} ${summary.frame.name}（${summary.frame.weight.toFixed(3)} kg）`,
    `套件：${summary.groupset.name}（${summary.groupset.crank} / ${summary.groupset.cassette} · ${summary.groupset.weight.toFixed(3)} kg）`,
    `前轮：${summary.frontWheel.brand} ${summary.frontWheel.model}（${summary.frontWheel.depth}mm · ${summary.frontWheel.weight.toFixed(3)} kg）`,
    `后轮：${summary.rearWheel.brand} ${summary.rearWheel.model}（${summary.rearWheel.depth}mm · ${summary.rearWheel.weight.toFixed(3)} kg）`,
    `整车重量：${summary.weight.toFixed(2)} kg`,
    `参考总价：${formatExportPrice(summary.price)}`,
    `五维：${attributes}`
  ].join('\n');
}

// ───────────────────────── F-NEW-009 分享链接粘贴导入 ─────────────────────────

export type ShareInputParseResult =
  | { ok: true; token: string; state: BuildState }
  | { ok: false; error: string };

/** 提取 token：支持完整 URL（含 #b=…）、#b=… 片段、裸 token 三形态；格式不符返回 null */
export function extractShareToken(raw: string): string | null {
  const text = (typeof raw === 'string' ? raw : '').trim();
  if (!text) return null;
  let token = text;
  const hashIndex = text.indexOf(SHARE_HASH_PREFIX);
  if (hashIndex >= 0) {
    token = text.slice(hashIndex + SHARE_HASH_PREFIX.length).split(/[&#\s]/)[0] ?? '';
  }
  if (!token) return null;
  // base64url 字符集（可选尾部 = 填充），杜绝把任意 URL/整段文字误当 token
  if (!/^[A-Za-z0-9_-]+={0,2}$/.test(token)) return null;
  return token;
}

/** 目录中不存在的部件 id 按 resolveParts 语义回退默认件（F-DATA-002 事实说明） */
export function normalizeSharedState(state: BuildState): BuildState {
  const frameId = FRAMES.some((item) => item.id === state.frameId) ? state.frameId : DEFAULT_BUILD.frameId;
  const frontWheelId = WHEELSETS.some((item) => item.id === state.frontWheelId)
    ? state.frontWheelId
    : DEFAULT_BUILD.frontWheelId;
  const rearWheelId = WHEELSETS.some((item) => item.id === state.rearWheelId)
    ? state.rearWheelId
    : DEFAULT_BUILD.rearWheelId;
  const groupsetId = GROUPSETS.some((item) => item.id === state.groupsetId)
    ? state.groupsetId
    : DEFAULT_BUILD.groupsetId;
  return { ...state, frameId, frontWheelId, rearWheelId, groupsetId, paint: { ...state.paint } };
}

/** 解析粘贴输入：合法则返回可直接写入 appStore 的归一 BuildState，否则返回行内错误 */
export function parseShareImport(raw: string): ShareInputParseResult {
  const text = (typeof raw === 'string' ? raw : '').trim();
  if (!text) return { ok: false, error: '请粘贴分享链接、#b= 片段或裸 token' };
  const token = extractShareToken(text);
  if (!token) {
    return { ok: false, error: '分享链接格式无效：应为完整链接（含 #b=）、#b= 片段或裸 token' };
  }
  let decoded: BuildState | null = null;
  try {
    decoded = decodeBuildState(token);
  } catch {
    decoded = null;
  }
  if (!decoded) {
    return { ok: false, error: '分享链接校验失败：内容被截断、含非法 HEX 或未知枚举' };
  }
  const normalized = normalizeSharedState(decoded);
  const validation = validateBuildState(normalized);
  if (!validation.ok) {
    return { ok: false, error: `分享链接校验失败：${validation.error}` };
  }
  return { ok: true, token, state: validation.state };
}

// ───────────────────────── F-NEW-003 规格卡 PNG（Canvas 2D，无外部库） ─────────────────────────

export const SPEC_CARD_WIDTH = 1080;
export const SPEC_CARD_HEIGHT = 1440;

export interface SpecCardInput {
  name: string;
  state: BuildState;
  summary?: BuildSummary;
  savedAt?: number;
}

const CARD_BG = '#0b0b0f';
const CARD_PANEL = '#17171c';
const CARD_TEXT = '#f2f2f3';
const CARD_TEXT_2 = 'rgba(255, 255, 255, .72)';
const CARD_TEXT_3 = 'rgba(255, 255, 255, .46)';
const CARD_LINE = 'rgba(255, 255, 255, .12)';
const CARD_BRAND = '#e0342b';
const CARD_WARNING = '#e9b44c';
const CARD_TRACK = 'rgba(255, 255, 255, .10)';

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function fillRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string
): void {
  ctx.fillStyle = color;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fill();
}

function strokeRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.stroke();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function formatCardDate(savedAt: number | undefined): string {
  const date = new Date(typeof savedAt === 'number' && Number.isFinite(savedAt) ? savedAt : Date.now());
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** 在传入的 Canvas 2D 上下文上绘制规格卡（固定 1080×1440 设计坐标）；可注入 mock ctx 单测 */
export function drawSpecCard(ctx: CanvasRenderingContext2D, input: SpecCardInput): void {
  const summary = input.summary ?? computeSummary(input.state);
  const name = (typeof input.name === 'string' ? input.name : '').trim().slice(0, BUILD_NAME_MAX) || `${summary.frame.name} 定制方案`;

  // 背景
  ctx.fillStyle = CARD_BG;
  ctx.fillRect(0, 0, SPEC_CARD_WIDTH, SPEC_CARD_HEIGHT);

  // LOGAN 大字水印（低透明度）
  ctx.save();
  ctx.globalAlpha = 0.06;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 300px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LOGAN', 540, 760);
  ctx.restore();

  // 顶部品牌条
  ctx.fillStyle = CARD_BRAND;
  ctx.fillRect(0, 0, SPEC_CARD_WIDTH, 12);

  // 头部
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = CARD_TEXT;
  ctx.font = '700 40px Arial, sans-serif';
  ctx.fillText('LOGAN BIKE', 72, 104);
  ctx.fillStyle = CARD_TEXT_3;
  ctx.font = '500 22px Arial, sans-serif';
  ctx.fillText('SPEC CARD · 方案规格卡', 72, 148);
  ctx.textAlign = 'right';
  ctx.fillText(formatCardDate(input.savedAt), 1008, 104);
  ctx.textAlign = 'left';

  // 车名面板
  fillRoundRect(ctx, 72, 190, 936, 150, 20, CARD_PANEL);
  strokeRoundRect(ctx, 72, 190, 936, 150, 20, CARD_LINE);
  ctx.fillStyle = CARD_TEXT;
  ctx.font = '700 52px Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(fitText(ctx, name, 872), 104, 258);
  ctx.fillStyle = CARD_TEXT_2;
  ctx.font = '500 26px Arial, sans-serif';
  ctx.fillText(
    fitText(ctx, `${summary.frame.brand} ${summary.frame.name} · ${summary.frame.position}`, 872),
    104,
    306
  );

  // 四部件明细
  fillRoundRect(ctx, 72, 372, 936, 480, 20, CARD_PANEL);
  strokeRoundRect(ctx, 72, 372, 936, 480, 20, CARD_LINE);
  ctx.fillStyle = CARD_TEXT_3;
  ctx.font = '700 24px Arial, sans-serif';
  ctx.fillText('四部件明细', 104, 418);
  const rows = [
    {
      label: '车架',
      value: `${summary.frame.brand} ${summary.frame.name}`,
      meta: `${summary.frame.position} · ${summary.frame.weight.toFixed(3)} kg`,
      price: summary.frame.price
    },
    {
      label: '套件',
      value: summary.groupset.name,
      meta: `${summary.groupset.crank} / ${summary.groupset.cassette} · ${summary.groupset.weight.toFixed(3)} kg`,
      price: summary.groupset.price
    },
    {
      label: '前轮',
      value: `${summary.frontWheel.brand} ${summary.frontWheel.model}`,
      meta: `${summary.frontWheel.depth}mm · ${summary.frontWheel.weight.toFixed(3)} kg`,
      price: summary.frontWheel.price
    },
    {
      label: '后轮',
      value: `${summary.rearWheel.brand} ${summary.rearWheel.model}`,
      meta: `${summary.rearWheel.depth}mm · ${summary.rearWheel.weight.toFixed(3)} kg`,
      price: summary.rearWheel.price
    }
  ];
  rows.forEach((row, index) => {
    const y = 502 + index * 94;
    fillRoundRect(ctx, 104, y - 26, 96, 52, 16, 'rgba(224, 52, 43, .22)');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = CARD_TEXT;
    ctx.font = '700 24px Arial, sans-serif';
    ctx.fillText(row.label, 152, y);
    ctx.textAlign = 'left';
    ctx.font = '600 28px Arial, sans-serif';
    ctx.fillText(fitText(ctx, row.value, 540), 224, y - 14);
    ctx.fillStyle = CARD_TEXT_3;
    ctx.font = '400 21px Arial, sans-serif';
    ctx.fillText(fitText(ctx, row.meta, 540), 224, y + 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = CARD_WARNING;
    ctx.font = '600 24px Arial, sans-serif';
    ctx.fillText(formatExportPrice(row.price), 976, y);
    ctx.textAlign = 'left';
  });

  // 重量 / 价格
  fillRoundRect(ctx, 72, 872, 456, 140, 20, CARD_PANEL);
  strokeRoundRect(ctx, 72, 872, 456, 140, 20, CARD_LINE);
  fillRoundRect(ctx, 552, 872, 456, 140, 20, CARD_PANEL);
  strokeRoundRect(ctx, 552, 872, 456, 140, 20, CARD_LINE);
  ctx.fillStyle = CARD_TEXT_3;
  ctx.font = '500 22px Arial, sans-serif';
  ctx.fillText('整车重量', 104, 918);
  ctx.fillText('参考总价', 584, 918);
  ctx.fillStyle = CARD_TEXT;
  ctx.font = '700 46px Arial, sans-serif';
  ctx.fillText(`${summary.weight.toFixed(2)} kg`, 104, 974);
  ctx.fillText(formatExportPrice(summary.price), 584, 974);

  // 五维属性
  fillRoundRect(ctx, 72, 1040, 936, 300, 20, CARD_PANEL);
  strokeRoundRect(ctx, 72, 1040, 936, 300, 20, CARD_LINE);
  ctx.fillStyle = CARD_TEXT_3;
  ctx.font = '700 24px Arial, sans-serif';
  ctx.fillText('五维属性', 104, 1082);
  ATTRIBUTE_KEYS.forEach((key, index) => {
    const y = 1128 + index * 44;
    const value = Math.max(0, Math.min(100, summary.attributes[key]));
    ctx.textAlign = 'left';
    ctx.fillStyle = CARD_TEXT_2;
    ctx.font = '600 22px Arial, sans-serif';
    ctx.fillText(ATTRIBUTE_LABELS[key], 104, y);
    fillRoundRect(ctx, 300, y - 6, 500, 12, 6, CARD_TRACK);
    if (value > 0) fillRoundRect(ctx, 300, y - 6, Math.round((500 * value) / 100), 12, 6, CARD_BRAND);
    ctx.textAlign = 'right';
    ctx.fillStyle = CARD_TEXT;
    ctx.font = '600 22px Arial, sans-serif';
    ctx.fillText(formatExportNumber(summary.attributes[key]), 976, y);
  });
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // 页脚 / 水印文字
  ctx.fillStyle = CARD_TEXT_3;
  ctx.font = '500 20px Arial, sans-serif';
  ctx.fillText('LOGAN BIKE · SPEC CARD', 72, 1398);
  ctx.textAlign = 'right';
  ctx.fillText('watermark · LOGAN', 1008, 1398);
  ctx.textAlign = 'left';
}

/** 生成 PNG dataURL；任何失败抛错（调用方 toast，不产生半文件） */
export function specCardToDataUrl(input: SpecCardInput): string {
  if (typeof document === 'undefined') throw new Error('canvas unavailable');
  const canvas = document.createElement('canvas');
  canvas.width = SPEC_CARD_WIDTH;
  canvas.height = SPEC_CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas 2d context unavailable');
  drawSpecCard(ctx, input);
  const dataUrl = canvas.toDataURL('image/png');
  if (!dataUrl || !dataUrl.startsWith('data:image/png')) {
    throw new Error('png encoding failed');
  }
  return dataUrl;
}

/** 触发浏览器下载（H5）；调用前必须已拿到完整 dataURL */
export function downloadDataUrlFile(dataUrl: string, filename: string): void {
  if (typeof document === 'undefined') throw new Error('document unavailable');
  if (!dataUrl || !dataUrl.startsWith('data:')) throw new Error('invalid data url');
  let link: HTMLAnchorElement | null = null;
  try {
    link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
  } finally {
    if (link?.parentNode) link.parentNode.removeChild(link);
  }
}

/** 导出规格卡 PNG 到本地（H5 下载）；失败抛错交由调用方 toast */
export function exportSpecCardPng(input: SpecCardInput, filename?: string): string {
  const dataUrl = specCardToDataUrl(input);
  const summary = input.summary ?? computeSummary(input.state);
  const safeFileName = filename || `LOGAN-${summary.frame.id}-spec-${Date.now()}.png`;
  downloadDataUrlFile(dataUrl, safeFileName);
  return safeFileName;
}

/** 剪贴板复制：navigator.clipboard 失败时回退隐藏 textarea + execCommand('copy') */
export async function copyTextWithFallback(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to textarea fallback
  }
  try {
    if (typeof document === 'undefined') return false;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '0';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    if (typeof textarea.setSelectionRange === 'function') {
      textarea.setSelectionRange(0, text.length);
    }
    const copied = typeof document.execCommand === 'function' ? document.execCommand('copy') : false;
    if (textarea.parentNode) textarea.parentNode.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}
