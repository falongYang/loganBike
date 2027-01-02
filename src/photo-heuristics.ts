import type { AvatarConfig, BodyParams, HairStyle } from './types';
import {
  HAIR_COLORS,
  SKIN_TONES,
  makeAvatarConfig,
} from './avatar';

/**
 * 照片/视频 → 拟人化角色：本地启发式管线（规格 §2.0 / §2.1 / §2.4，需求 8 P1）。
 *
 * 纯函数模块：零 DOM 依赖、零网络请求。所有映射表与阈值落盘本文件（配方资产），
 * 由调用方（src/ui.ts）用 <input type="file"> + createImageBitmap + canvas 在
 * 浏览器内存中喂入像素数据；原始文件即用即弃，不落任何持久存储。
 *
 * 定位口径：风格化映射，不是照片复刻。置信度低时拒绝生成，不硬编结果、不做空响应兜底。
 */

/* ===== 前置校验常量（规格 §2.1 步骤 1 / §2.4） ===== */

export const PHOTO_ACCEPTED_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp'];
export const PHOTO_MAX_BYTES = 10 * 1024 * 1024; // ≤10MB
export const PHOTO_MIN_DIMENSION = 256; // 建议且强校验 ≥256px
export const VIDEO_ACCEPTED_TYPES: readonly string[] = ['video/mp4', 'video/webm', 'video/quicktime'];
export const VIDEO_MAX_SECONDS = 60; // 时长上限，超出提示拒绝

export type ValidationFailure = { ok: false; reason: string };
export type ValidationOk = { ok: true };

export function validatePhotoFile(meta: { type: string; size: number }): ValidationOk | ValidationFailure {
  if (!PHOTO_ACCEPTED_TYPES.includes(meta.type)) {
    return { ok: false, reason: '仅支持 jpg / png / webp 格式照片' };
  }
  if (!Number.isFinite(meta.size) || meta.size <= 0) {
    return { ok: false, reason: '无法读取文件大小，请重新选择' };
  }
  if (meta.size > PHOTO_MAX_BYTES) {
    return { ok: false, reason: `照片超过 10MB 上限（当前 ${Math.round(meta.size / 1024 / 1024)}MB）` };
  }
  return { ok: true };
}

export function validateImageDimensions(width: number, height: number): ValidationOk | ValidationFailure {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { ok: false, reason: '图片解码失败，请换一张照片' };
  }
  if (width < PHOTO_MIN_DIMENSION || height < PHOTO_MIN_DIMENSION) {
    return { ok: false, reason: `照片分辨率不足，短边需 ≥${PHOTO_MIN_DIMENSION}px（当前 ${Math.round(width)}×${Math.round(height)}）` };
  }
  return { ok: true };
}

/** durationSeconds 缺省时只校验类型与大小（元数据读取前的预检）。 */
export function validateVideoFile(meta: { type: string; size: number }, durationSeconds?: number): ValidationOk | ValidationFailure {
  if (!VIDEO_ACCEPTED_TYPES.includes(meta.type)) {
    return { ok: false, reason: '仅支持 mp4 / webm / mov 格式视频' };
  }
  if (!Number.isFinite(meta.size) || meta.size <= 0) {
    return { ok: false, reason: '无法读取文件大小，请重新选择' };
  }
  if (meta.size > PHOTO_MAX_BYTES) {
    return { ok: false, reason: `视频超过 10MB 上限（当前 ${Math.round(meta.size / 1024 / 1024)}MB）` };
  }
  if (durationSeconds === undefined) return { ok: true };
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return { ok: false, reason: '无法读取视频时长，请换一个视频' };
  }
  if (durationSeconds > VIDEO_MAX_SECONDS) {
    return { ok: false, reason: `视频超过 ${VIDEO_MAX_SECONDS}s 上限（当前 ${Math.round(durationSeconds)}s），请截取后再试` };
  }
  return { ok: true };
}

/* ===== 色彩工具与色板最近邻映射 ===== */

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export function hexToRgb(hex: string): RgbColor {
  const value = parseInt(hex.replace('#', ''), 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const to = (v: number): string => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`.toUpperCase();
}

export function luminance(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function colorDistance(a: RgbColor, b: RgbColor): number {
  // 加权欧氏距离（近似感知差），权重沿用 ITU-R BT.601 感知亮度比例。
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(2 * dr * dr + 4 * dg * dg + 3 * db * db);
}

/** 最近邻映射到给定色板，返回 {hex, index}。 */
export function nearestPaletteColor(color: RgbColor, palette: readonly string[]): { hex: string; index: number } {
  let bestIndex = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (let i = 0; i < palette.length; i += 1) {
    const distance = colorDistance(color, hexToRgb(palette[i]));
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = i;
    }
  }
  return { hex: palette[bestIndex], index: bestIndex };
}

/* ===== 肤色判定（规则式，非 ML） ===== */

/**
 * 规则 A（RGB 逐像素）：r>g、r>b、色差阈值；规则 B（亮度域）排除过暗/过亮。
 * 仅作聚类原料——最终肤色取区域中位数再映射色板，单像素误差不敏感。
 */
export function isSkinPixel(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const ruleA = r > 60 && g > 30 && b > 15
    && max - min > 12
    && r > g && r > b
    && Math.abs(r - g) > 8;
  const ruleB = luminance(r, g, b) > 35 && luminance(r, g, b) < 250;
  return ruleA && ruleB;
}

export function isDarkHairPixel(r: number, g: number, b: number): boolean {
  // 头发候选：显著暗于中间灰且不是肤色（避免把脸或浅灰背景判成发）。
  return luminance(r, g, b) < 90 && !isSkinPixel(r, g, b);
}

/* ===== 像素栅格与置信度门控 ===== */

/** 与 ImageData 结构兼容的最小栅格（测试可直接构造）。 */
export interface RasterPixels {
  width: number;
  height: number;
  data: Uint8ClampedArray; // RGBA
}

/** 人脸候选区域（像素坐标，含界）。 */
export interface FaceRegion {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** 拒绝生成（置信度不足）。不硬编结果。 */
export type PhotoEstimateRejection = { ok: false; reason: string; confidence: number };

export interface AvatarEstimates {
  skinTone: string;
  skinToneSampleColor: string;
  hairColor: string;
  hairColorConfident: boolean;
  hairClass: HairClass;
  hairStyle: HairStyle;
  heightCm: number;
  weightIndex: number;
  bodyShape: BodyParams['bodyShape'];
  faceRegion: FaceRegion;
}

export interface PhotoEstimateSuccess {
  ok: true;
  config: AvatarConfig;
  confidence: number; // 0–100
  estimates: AvatarEstimates;
}

export type PhotoEstimateResult = PhotoEstimateSuccess | PhotoEstimateRejection;

/** 置信度门限：低于此值拒绝生成（规格 §2.1 风险条：低置信度提示并拒绝，不硬编）。 */
export const MIN_ESTIMATE_CONFIDENCE = 35;
/** 全帧亮度标准差下限：低于此值视为画面内容不足（纯色/过曝图）。 */
export const MIN_IMAGE_LUMINANCE_STDDEV = 6;
/** 抽帧清晰度下限（拉普拉斯方差）：低于此值判定抽帧质量差。 */
export const MIN_FRAME_SHARPNESS = 8;

/* ===== 人脸区域粗定位：肤色聚类 + 中心偏上椭圆假设（规格 §2.1 步骤 2） ===== */

interface FaceLocation {
  face: FaceRegion;
  confidence: number;
  skinRatio: number;
  concentration: number;
}

function inCentralUpperEllipse(x: number, y: number, width: number, height: number): boolean {
  const cx = width / 2;
  const cy = height * 0.42;
  const rx = width * 0.34;
  const ry = height * 0.45;
  const dx = (x - cx) / rx;
  const dy = (y - cy) / ry;
  return dx * dx + dy * dy <= 1;
}

function luminanceStddev(pixels: RasterPixels): number {
  const { data } = pixels;
  const total = pixels.width * pixels.height;
  const stride = Math.max(1, Math.floor(total / 20000));
  let sum = 0;
  let sumSq = 0;
  let count = 0;
  for (let i = 0; i < total; i += stride) {
    const l = luminance(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
    sum += l;
    sumSq += l * l;
    count += 1;
  }
  const mean = sum / count;
  return Math.sqrt(Math.max(0, sumSq / count - mean * mean));
}

export function locateFaceRegion(pixels: RasterPixels): { ok: true; location: FaceLocation } | { ok: false; reason: string } {
  const { width, height, data } = pixels;
  const stddev = luminanceStddev(pixels);
  if (stddev < MIN_IMAGE_LUMINANCE_STDDEV) {
    return { ok: false, reason: '画面内容不足（过暗/纯色/过曝），无法识别人物，请换一张照片' };
  }

  // 逐行统计椭圆内肤色像素（行投影），用于带状聚类分离脸区与躯干/手臂。
  const rowCount = new Int32Array(height);
  const rowXMin = new Int32Array(height).fill(width);
  const rowXMax = new Int32Array(height).fill(-1);
  let skinCount = 0;
  let insideCount = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      if (!isSkinPixel(data[i], data[i + 1], data[i + 2])) continue;
      skinCount += 1;
      if (inCentralUpperEllipse(x, y, width, height)) {
        insideCount += 1;
        rowCount[y] += 1;
        if (x < rowXMin[y]) rowXMin[y] = x;
        if (x > rowXMax[y]) rowXMax[y] = x;
      }
    }
  }

  const total = width * height;
  const skinRatio = skinCount / total;
  const insideRatio = insideCount / total;
  const concentration = skinCount > 0 ? insideCount / skinCount : 0;

  // 门控：肤色占比异常（太少=没脸；太多=全图肤色背景图）、聚集度差 → 拒绝。
  if (skinCount < total * 0.008 || insideCount < total * 0.004) {
    return { ok: false, reason: '未在画面中心偏上区域找到足量肤色像素，请使用含正脸的照片' };
  }
  if (skinRatio > 0.75) {
    return { ok: false, reason: '肤色像素占画面比例异常（可能是非人物照片），已拒绝生成' };
  }
  if (concentration < 0.35) {
    return { ok: false, reason: '肤色像素过于分散（可能多人/复杂背景），置信度不足，已拒绝生成' };
  }

  // 带状聚类：以椭圆内最密肤色行为峰，取第一条连续密集行带作为脸区
  //（脖颈间隙容忍 ≤4 行；躯干/手臂被密度谷切断，不并入脸区）。
  let peak = 0;
  for (let y = 0; y < height; y += 1) {
    if (rowCount[y] > peak) peak = rowCount[y];
  }
  const bandThreshold = Math.max(3, Math.round(peak * 0.45));
  let yStart = -1;
  for (let y = 0; y < height; y += 1) {
    if (rowCount[y] >= bandThreshold) {
      yStart = y;
      break;
    }
  }
  if (yStart < 0) {
    return { ok: false, reason: '未在画面中心偏上区域找到足量肤色像素，请使用含正脸的照片' };
  }
  const gapTolerance = 4;
  let yEnd = yStart;
  let gap = 0;
  for (let y = yStart + 1; y < height; y += 1) {
    if (rowCount[y] >= bandThreshold) {
      yEnd = y;
      gap = 0;
    } else {
      gap += 1;
      if (gap > gapTolerance) break;
    }
  }
  let xMin = width;
  let xMax = -1;
  for (let y = yStart; y <= yEnd; y += 1) {
    if (rowCount[y] < bandThreshold) continue;
    if (rowXMin[y] < xMin) xMin = rowXMin[y];
    if (rowXMax[y] > xMax) xMax = rowXMax[y];
  }
  if (yEnd - yStart + 1 < 8 || xMax - xMin + 1 < 8) {
    return { ok: false, reason: '人脸候选区域过小，置信度不足，已拒绝生成' };
  }

  const margin = Math.round(Math.min(width, height) * 0.01);
  const face: FaceRegion = {
    x0: Math.max(0, xMin - margin),
    y0: Math.max(0, yStart - margin),
    x1: Math.min(width - 1, xMax + margin),
    y1: Math.min(height - 1, yEnd + margin),
  };
  const sizeScore = clamp01((insideRatio - 0.004) / 0.12);
  const concentrationScore = clamp01((concentration - 0.35) / 0.5);
  const stddevScore = clamp01((stddev - MIN_IMAGE_LUMINANCE_STDDEV) / 24);
  const confidence = Math.round(100 * (0.4 * sizeScore + 0.4 * concentrationScore + 0.2 * stddevScore));
  return { ok: true, location: { face, confidence, skinRatio, concentration } };
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

function medianOf(samples: RgbColor[]): RgbColor {
  const pick = (key: 'r' | 'g' | 'b'): number => {
    const sorted = samples.map((s) => s[key]).sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  };
  return { r: pick('r'), g: pick('g'), b: pick('b') };
}

/* ===== 发型三分类（规格 §2.1 步骤 5：长发/短发/极短） ===== */

export type HairClass = 'long' | 'short' | 'buzz';

export const HAIR_CLASS_TO_STYLES: Record<HairClass, HairStyle> = {
  long: 'ponytail',
  short: 'short',
  buzz: 'buzz',
};

export interface HairSignals {
  /** 顶部发带深度 / 脸区高度（越大越可能长发）。 */
  topDepthRatio: number;
  /** 脸区两侧暗像素相对量（长发披肩会显著升高）。 */
  sideRatio: number;
}

export function classifyHairLength(signals: HairSignals): HairClass {
  if (signals.topDepthRatio > 0.9 || signals.sideRatio > 0.55) return 'long';
  if (signals.topDepthRatio < 0.15 && signals.sideRatio < 0.18) return 'buzz';
  return 'short';
}

/* ===== 体型估算映射表（规格 §2.1 步骤 6，标注估算值） ===== */

/**
 * 头身比（主体高 / 脸高）→ 身高 cm。拍照距离未知，物理身高不可精确还原；
 * 这里按常见竖幅半身-全身构图给线性映射表，结果一律标注「估算值，可手动修正」。
 */
export function estimateHeightCm(headBodyRatio: number): number {
  const table: Array<{ ratio: number; cm: number }> = [
    { ratio: 2.0, cm: 158 },
    { ratio: 3.0, cm: 164 },
    { ratio: 4.5, cm: 172 },
    { ratio: 6.0, cm: 180 },
    { ratio: 7.5, cm: 188 },
  ];
  if (headBodyRatio <= table[0].ratio) return table[0].cm;
  for (let i = 1; i < table.length; i += 1) {
    if (headBodyRatio <= table[i].ratio) {
      const a = table[i - 1];
      const b = table[i];
      const t = (headBodyRatio - a.ratio) / (b.ratio - a.ratio);
      return Math.round(a.cm + t * (b.cm - a.cm));
    }
  }
  return table[table.length - 1].cm;
}

/** 躯干宽 / 脸宽倍数 → 体重感 0–100（3.0 倍脸宽为中性 50）。 */
export function estimateWeightIndex(torsoToFaceWidth: number): number {
  return Math.round(Math.min(100, Math.max(0, (torsoToFaceWidth / 3.0) * 50)));
}

/** 体重感 → 三体型权重（渲染端归一化）。 */
export function estimateBodyShape(weightIndex: number): BodyParams['bodyShape'] {
  const sturdy = Math.round(clamp01((weightIndex - 50) / 50) * 70);
  const slim = Math.round(clamp01((50 - weightIndex) / 50) * 70);
  const athletic = 100 - slim - sturdy;
  return { slim, athletic, sturdy };
}

/* ===== 主管线：单帧像素 → 估算结果 或 拒绝 ===== */

export function estimateAvatarFromPhoto(pixels: RasterPixels, name: string): PhotoEstimateResult {
  const dimensionCheck = validateImageDimensions(pixels.width, pixels.height);
  if (!dimensionCheck.ok) return { ok: false, reason: dimensionCheck.reason, confidence: 0 };

  const located = locateFaceRegion(pixels);
  if (!located.ok) return { ok: false, reason: located.reason, confidence: 0 };
  const { face, confidence } = located.location;
  if (confidence < MIN_ESTIMATE_CONFIDENCE) {
    return {
      ok: false,
      reason: '人脸区域置信度过低（光照/逆光/遮挡），已拒绝生成，请更换光照良好的正脸照片',
      confidence,
    };
  }

  const faceWidth = face.x1 - face.x0 + 1;
  const faceHeight = face.y1 - face.y0 + 1;
  const { width, height, data } = pixels;

  /* 肤色提取：脸区肤色像素中位数 → 色板最近邻（§2.1 步骤 3）。 */
  const skinSamples: RgbColor[] = [];
  for (let y = face.y0; y <= face.y1; y += 1) {
    for (let x = face.x0; x <= face.x1; x += 1) {
      const i = (y * width + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      if (isSkinPixel(r, g, b)) {
        skinSamples.push({ r, g, b });
      }
    }
  }
  if (skinSamples.length < 30) {
    return { ok: false, reason: '脸部区域肤色样本不足，已拒绝生成', confidence };
  }
  const skinMedian = medianOf(skinSamples);
  const skinTone = nearestPaletteColor(skinMedian, SKIN_TONES).hex;

  /* 发色提取：脸部上方环带暗像素中位色 → 发色板（§2.1 步骤 4）。 */
  const bandTop = Math.max(0, face.y0 - Math.round(faceHeight * 0.55));
  const bandBottom = Math.max(0, face.y0 - Math.round(faceHeight * 0.06));
  const bandX0 = Math.max(0, face.x0 - Math.round(faceWidth * 0.15));
  const bandX1 = Math.min(width - 1, face.x1 + Math.round(faceWidth * 0.15));
  const hairSamples: RgbColor[] = [];
  let hairTopY = face.y0;
  const sideSampleCount = { value: 0 };
  const faceSpanBottom = Math.min(height - 1, face.y1 + Math.round(faceHeight * 1.2));
  for (let y = bandTop; y <= faceSpanBottom; y += 1) {
    for (let x = bandX0; x <= bandX1; x += 1) {
      const inTopBand = y < bandBottom;
      const inSideBand = y >= face.y0 && y <= faceSpanBottom && (x < face.x0 || x > face.x1);
      if (!inTopBand && !inSideBand) continue;
      const i = (y * width + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      if (!isDarkHairPixel(r, g, b)) continue;
      if (inTopBand) {
        hairSamples.push({ r, g, b });
        if (y < hairTopY) hairTopY = y;
      } else {
        sideSampleCount.value += 1;
      }
    }
  }

  const hairColorConfident = hairSamples.length >= 24;
  const hairColor = hairColorConfident
    ? nearestPaletteColor(medianOf(hairSamples), HAIR_COLORS).hex
    : HAIR_COLORS[1]; // 中性深棕兜底：仅发色单字段，确认页可修正（非整体硬编）。

  /* 发型启发：顶部发带深度 + 侧面暗像素比（§2.1 步骤 5）。 */
  const topDepthRatio = clamp01((face.y0 - hairTopY) / faceHeight);
  const sideReference = Math.max(1, (faceSpanBottom - face.y0) * faceWidth * 0.25);
  const sideRatio = clamp01(sideSampleCount.value / sideReference);
  const hairClass = classifyHairLength({ topDepthRatio, sideRatio });
  const hairStyle = HAIR_CLASS_TO_STYLES[hairClass];

  /* 体型估算：主体高（肤色+发色掩膜下行投影）/ 脸高 = 头身比；躯干带宽比 → 体重感。 */
  const subjectBottom = findSubjectBottom(pixels, face);
  const subjectHeight = Math.max(faceHeight, subjectBottom - face.y0);
  const headBodyRatio = subjectHeight / faceHeight;
  const torsoY = Math.min(height - 1, face.y1 + Math.round(faceHeight * 0.9));
  const torsoWidth = measureMaskWidth(pixels, torsoY, face);
  const heightCm = estimateHeightCm(headBodyRatio);
  const weightIndex = estimateWeightIndex(torsoWidth / faceWidth);
  const bodyShape = estimateBodyShape(weightIndex);

  const config = buildAvatarConfigFromEstimates({
    skinTone,
    hairColor,
    hairStyle,
    heightCm,
    weightIndex,
    bodyShape,
  }, name);

  return {
    ok: true,
    config,
    confidence,
    estimates: {
      skinTone,
      skinToneSampleColor: rgbToHex(skinMedian.r, skinMedian.g, skinMedian.b),
      hairColor,
      hairColorConfident,
      hairClass,
      hairStyle,
      heightCm,
      weightIndex,
      bodyShape,
      faceRegion: face,
    },
  };
}

/** 由估算值组装 AvatarConfig（其余五官取中性预设，交捏捏编辑器微调）。 */
export function buildAvatarConfigFromEstimates(
  estimates: Pick<AvatarEstimates, 'skinTone' | 'hairColor' | 'hairStyle' | 'heightCm' | 'weightIndex' | 'bodyShape'>,
  name: string,
): AvatarConfig {
  return makeAvatarConfig(name, {
    body: {
      heightCm: Math.round(estimates.heightCm),
      weightIndex: Math.round(estimates.weightIndex),
      bodyShape: estimates.bodyShape,
    },
    head: {
      skinTone: estimates.skinTone,
      hairColor: estimates.hairColor,
      hairStyle: estimates.hairStyle,
    },
  });
}

/** 主体下缘：脸区下方肤色/暗色掩膜行投影的最后显著行。 */
function findSubjectBottom(pixels: RasterPixels, face: FaceRegion): number {
  const { width, height, data } = pixels;
  const xMid0 = Math.max(0, face.x0 - Math.round((face.x1 - face.x0) * 0.6));
  const xMid1 = Math.min(width - 1, face.x1 + Math.round((face.x1 - face.x0) * 0.6));
  let bottom = face.y1;
  for (let y = face.y1; y < height; y += 1) {
    let maskCount = 0;
    for (let x = xMid0; x <= xMid1; x += 2) {
      const i = (y * width + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      if (isSkinPixel(r, g, b) || isDarkHairPixel(r, g, b)) maskCount += 1;
    }
    const rowSamples = Math.ceil((xMid1 - xMid0) / 2) || 1;
    if (maskCount / rowSamples > 0.12) bottom = y;
  }
  return bottom;
}

/** 某行的掩膜宽度（肤色或暗色像素的水平投影跨度）。 */
function measureMaskWidth(pixels: RasterPixels, y: number, face: FaceRegion): number {
  const { width, data } = pixels;
  let left = -1;
  let right = -1;
  for (let x = 0; x < width; x += 1) {
    const i = (y * width + x) * 4;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const masked = isSkinPixel(r, g, b) || (isDarkHairPixel(r, g, b) && y <= face.y1);
    if (masked) {
      if (left < 0) left = x;
      right = x;
    }
  }
  return left < 0 ? face.x1 - face.x0 + 1 : right - left + 1;
}

/* ===== 视频抽帧清晰度评分（规格 §2.4：拉普拉斯方差近似，§2.4 P1） ===== */

/** 灰度化 + 拉普拉斯核（0,-1,0;-1,4,-1;0,-1,0）方差近似清晰度评分。 */
export function sharpnessScore(pixels: RasterPixels): number {
  const { width, height, data } = pixels;
  if (width < 3 || height < 3) return 0;
  const gray = new Float32Array(width * height);
  for (let i = 0; i < width * height; i += 1) {
    gray[i] = luminance(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
  }
  let sum = 0;
  let sumSq = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const i = y * width + x;
      const lap = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - width] - gray[i + width];
      sum += lap;
      sumSq += lap * lap;
      count += 1;
    }
  }
  if (count === 0) return 0;
  const mean = sum / count;
  return sumSq / count - mean * mean;
}

/** 抽帧质量门控：最高分帧仍不达标 → 拒绝（不做空响应兜底）。 */
export function validateFrameSharpness(bestScore: number, sampledFrames: number): ValidationOk | ValidationFailure {
  if (sampledFrames === 0) {
    return { ok: false, reason: '未能从视频中取出任何帧，请换一个视频' };
  }
  if (bestScore < MIN_FRAME_SHARPNESS) {
    return { ok: false, reason: '抽帧清晰度过低（画面模糊/抖动），已拒绝生成，请提供更清晰的视频' };
  }
  return { ok: true };
}
