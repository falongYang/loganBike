import { describe, expect, it } from 'vitest';
import {
  HAIR_CLASS_TO_STYLES,
  MIN_FRAME_SHARPNESS,
  PHOTO_MAX_BYTES,
  PHOTO_MIN_DIMENSION,
  VIDEO_MAX_SECONDS,
  buildAvatarConfigFromEstimates,
  classifyHairLength,
  estimateAvatarFromPhoto,
  estimateBodyShape,
  estimateHeightCm,
  estimateWeightIndex,
  hexToRgb,
  isSkinPixel,
  locateFaceRegion,
  nearestPaletteColor,
  rgbToHex,
  sharpnessScore,
  validateFrameSharpness,
  validateImageDimensions,
  validatePhotoFile,
  validateVideoFile,
} from '../src/lib/photo-heuristics';
import { HAIR_COLORS, SKIN_TONES } from '../src/lib/avatar';
import type { RasterPixels } from '../src/lib/photo-heuristics';

type PixelFill = (x: number, y: number) => [number, number, number];

function makeRaster(width: number, height: number, fill: PixelFill): RasterPixels {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b] = fill(x, y);
      const i = (y * width + x) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
  }
  return { width, height, data };
}

/** 合成「正脸照」：灰底 + 中央偏上肤色椭圆脸 + 脸上方深色发带。 */
function portraitRaster(width: number, height: number, opts?: { hairTop?: number; sideHair?: boolean }): RasterPixels {
  const cx = Math.round(width / 2);
  const cy = Math.round(height * 0.41);
  const faceRx = Math.round(width * 0.16);
  const faceRy = Math.round(height * 0.2);
  const hairTop = opts?.hairTop ?? Math.max(0, cy - faceRy - 24);
  return makeRaster(width, height, (x, y) => {
    const dx = (x - cx) / faceRx;
    const dy = (y - cy) / faceRy;
    if (dx * dx + dy * dy <= 1) return [232, 180, 140]; // 肤色 #E8B48C
    if (y >= hairTop && y < cy - faceRy && Math.abs(x - cx) <= faceRx + 8) return [27, 27, 31]; // 发色 #1B1B1F
    if (opts?.sideHair && y >= cy - faceRy && y <= cy + faceRy * 2.4 && (Math.abs(x - cx) >= faceRx + 2) && Math.abs(x - cx) <= faceRx + 12) {
      return [27, 27, 31];
    }
    return [128, 128, 128]; // 灰背景
  });
}

describe('photo file validation (规格 §2.1 步骤 1)', () => {
  it('accepts jpg/png/webp within 10MB', () => {
    expect(validatePhotoFile({ type: 'image/jpeg', size: 1024 }).ok).toBe(true);
    expect(validatePhotoFile({ type: 'image/png', size: PHOTO_MAX_BYTES }).ok).toBe(true);
    expect(validatePhotoFile({ type: 'image/webp', size: 1 }).ok).toBe(true);
  });

  it('rejects unsupported types and oversize files', () => {
    const wrongType = validatePhotoFile({ type: 'image/gif', size: 100 });
    expect(wrongType.ok).toBe(false);
    if (!wrongType.ok) expect(wrongType.reason).toContain('jpg');
    const oversize = validatePhotoFile({ type: 'image/jpeg', size: PHOTO_MAX_BYTES + 1 });
    expect(oversize.ok).toBe(false);
    if (!oversize.ok) expect(oversize.reason).toContain('10MB');
  });

  it('rejects images below 256px', () => {
    expect(validateImageDimensions(PHOTO_MIN_DIMENSION, PHOTO_MIN_DIMENSION).ok).toBe(true);
    const small = validateImageDimensions(200, 300);
    expect(small.ok).toBe(false);
    if (!small.ok) expect(small.reason).toContain('256');
  });

  it('rejects videos over 60s and unsupported types', () => {
    expect(validateVideoFile({ type: 'video/mp4', size: 1024 }, 60).ok).toBe(true);
    const tooLong = validateVideoFile({ type: 'video/mp4', size: 1024 }, VIDEO_MAX_SECONDS + 0.5);
    expect(tooLong.ok).toBe(false);
    if (!tooLong.ok) expect(tooLong.reason).toContain('60');
    expect(validateVideoFile({ type: 'video/avi', size: 1024 }, 10).ok).toBe(false);
  });
});

describe('palette nearest-neighbor mapping (肤色/发色色板映射)', () => {
  it('maps exact palette colors to themselves', () => {
    for (const hex of SKIN_TONES) {
      expect(nearestPaletteColor(hexToRgb(hex), SKIN_TONES).hex).toBe(hex);
    }
    for (const hex of HAIR_COLORS) {
      expect(nearestPaletteColor(hexToRgb(hex), HAIR_COLORS).hex).toBe(hex);
    }
  });

  it('maps a light skin sample to the lightest tone', () => {
    const { hex } = nearestPaletteColor({ r: 248, g: 214, b: 196 }, SKIN_TONES);
    expect(hex).toBe(SKIN_TONES[0]);
  });

  it('round-trips hex/rgb', () => {
    expect(rgbToHex(232, 180, 140)).toBe('#E8B48C');
    expect(hexToRgb('#1B1B1F')).toEqual({ r: 27, g: 27, b: 31 });
  });

  it('detects skin pixels by rule', () => {
    expect(isSkinPixel(232, 180, 140)).toBe(true);
    expect(isSkinPixel(128, 128, 128)).toBe(false);
    expect(isSkinPixel(27, 27, 31)).toBe(false);
    expect(isSkinPixel(10, 200, 10)).toBe(false);
  });
});

describe('face region location (肤色聚类 + 中心偏上椭圆假设)', () => {
  it('locates the synthetic face and passes confidence gating', () => {
    const pixels = portraitRaster(256, 256);
    const located = locateFaceRegion(pixels);
    expect(located.ok).toBe(true);
    if (located.ok) {
      const { face } = located.location;
      expect(face.x0).toBeGreaterThan(60);
      expect(face.x1).toBeLessThan(196);
      expect(face.y0).toBeGreaterThan(40);
      expect(located.location.confidence).toBeGreaterThanOrEqual(35);
    }
  });

  it('rejects flat/over-exposed images (画面内容不足)', () => {
    const flat = makeRaster(256, 256, () => [200, 200, 200]);
    const located = locateFaceRegion(flat);
    expect(located.ok).toBe(false);
    if (!located.ok) expect(located.reason).toContain('画面内容不足');
  });

  it('rejects scattered skin pixels (多人/复杂背景 → 聚集度不足)', () => {
    const scattered = makeRaster(256, 256, (x, y) => {
      const blob1 = ((x - 34) / 30) ** 2 + ((y - 105) / 40) ** 2 <= 1;
      const blob2 = ((x - 222) / 30) ** 2 + ((y - 105) / 40) ** 2 <= 1;
      if (blob1 || blob2) return [220, 170, 130];
      return [128, 128, 128];
    });
    const located = locateFaceRegion(scattered);
    expect(located.ok).toBe(false);
    if (!located.ok) expect(located.reason).toContain('拒绝');
  });
});

describe('estimateAvatarFromPhoto (方案 A 主管线)', () => {
  it('estimates skin/hair from a synthetic portrait', () => {
    const pixels = portraitRaster(256, 256, { hairTop: 30 });
    const result = estimateAvatarFromPhoto(pixels, '照片形象');
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('expected success');
    expect(result.config.head.skinTone).toBe('#E8B48C');
    expect(result.config.head.hairColor).toBe('#1B1B1F');
    expect(result.config.head.hairStyle).toBe('short');
    expect(result.config.body.heightCm).toBeGreaterThanOrEqual(150);
    expect(result.config.body.heightCm).toBeLessThanOrEqual(200);
    expect(result.estimates.faceRegion.y1).toBeGreaterThan(result.estimates.faceRegion.y0);
  });

  it('classifies long hair when top band is deep and side hair is wide', () => {
    const pixels = portraitRaster(256, 256, { hairTop: 8, sideHair: true });
    const result = estimateAvatarFromPhoto(pixels, '长发');
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('expected success');
    expect(result.estimates.hairClass).toBe('long');
    expect(result.config.head.hairStyle).toBe('ponytail');
  });

  it('estimates a taller body for a standing subject (头身比映射)', () => {
    // 768 高：小脸 + 长躯干肤色矩形，头身比约 6 → 估算身高应显著高于矮构图。
    const pixels = makeRaster(256, 768, (x, y) => {
      const dx = (x - 128) / 41;
      const dy = (y - 100) / 50;
      if (dx * dx + dy * dy <= 1) return [232, 180, 140]; // 脸
      if (y >= 40 && y < 54 && Math.abs(x - 128) <= 45) return [27, 27, 31]; // 发带
      if (y > 170 && y < 700 && Math.abs(x - 128) < 42) return [210, 165, 128]; // 躯干（暗一档肤色）
      return [128, 128, 128];
    });
    const result = estimateAvatarFromPhoto(pixels, '站立');
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('expected success');
    expect(result.estimates.heightCm).toBeGreaterThan(165);
  });

  it('refuses to generate on a non-portrait image (不硬编结果)', () => {
    const flat = makeRaster(256, 256, () => [200, 200, 200]);
    const result = estimateAvatarFromPhoto(flat, '空');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason.length).toBeGreaterThan(0);
      expect(result.confidence).toBe(0);
    }
  });
});

describe('hair length classification (发型三分类)', () => {
  it('maps classes to the spec subsets', () => {
    expect(HAIR_CLASS_TO_STYLES.long).toBe('ponytail');
    expect(HAIR_CLASS_TO_STYLES.short).toBe('short');
    expect(HAIR_CLASS_TO_STYLES.buzz).toBe('buzz');
  });

  it('classifies by top depth and side ratio boundaries', () => {
    expect(classifyHairLength({ topDepthRatio: 1.2, sideRatio: 0 })).toBe('long');
    expect(classifyHairLength({ topDepthRatio: 0.4, sideRatio: 0.8 })).toBe('long');
    expect(classifyHairLength({ topDepthRatio: 0.1, sideRatio: 0.1 })).toBe('buzz');
    expect(classifyHairLength({ topDepthRatio: 0.5, sideRatio: 0.3 })).toBe('short');
  });
});

describe('body estimation mapping tables (体型估算，标注估算值)', () => {
  it('interpolates height monotonically within range', () => {
    expect(estimateHeightCm(2)).toBe(158);
    expect(estimateHeightCm(4.5)).toBe(172);
    expect(estimateHeightCm(9)).toBe(188);
    expect(estimateHeightCm(3)).toBeGreaterThan(estimateHeightCm(2));
    expect(estimateHeightCm(5)).toBeLessThan(estimateHeightCm(6));
  });

  it('maps torso width to weight index and body shape', () => {
    expect(estimateWeightIndex(3)).toBe(50);
    expect(estimateWeightIndex(4.5)).toBe(75);
    expect(estimateWeightIndex(1.5)).toBe(25);
    const wide = estimateBodyShape(80);
    const slim = estimateBodyShape(20);
    expect(wide.sturdy).toBeGreaterThan(wide.slim);
    expect(slim.slim).toBeGreaterThan(slim.sturdy);
    expect(wide.athletic + wide.slim + wide.sturdy).toBe(100);
  });
});

describe('video frame sharpness (拉普拉斯方差近似，§2.4)', () => {
  it('scores sharp checkerboard far above smooth gradient', () => {
    const checker = makeRaster(64, 64, (x, y) => (((x + y) % 2 === 0 ? [0, 0, 0] : [255, 255, 255]) as [number, number, number]));
    const gradient = makeRaster(64, 64, (x) => ([x * 4, x * 4, x * 4] as [number, number, number]));
    const sharp = sharpnessScore(checker);
    const blurry = sharpnessScore(gradient);
    expect(sharp).toBeGreaterThan(MIN_FRAME_SHARPNESS);
    expect(blurry).toBeLessThan(MIN_FRAME_SHARPNESS);
    expect(sharp).toBeGreaterThan(blurry * 10);
    expect(validateFrameSharpness(sharp, 10).ok).toBe(true);
    const rejected = validateFrameSharpness(blurry, 10);
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) expect(rejected.reason).toContain('清晰度');
  });

  it('rejects when no frame was sampled (不做空响应兜底)', () => {
    const rejected = validateFrameSharpness(999, 0);
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) expect(rejected.reason).toContain('未能');
  });
});

describe('buildAvatarConfigFromEstimates (估算值 → 中性预设配置)', () => {
  it('fills unspecified features with neutral presets', () => {
    const config = buildAvatarConfigFromEstimates({
      skinTone: '#C68B62',
      hairColor: '#6B4423',
      hairStyle: 'short',
      heightCm: 178,
      weightIndex: 60,
      bodyShape: { slim: 20, athletic: 60, sturdy: 20 },
    }, '估算形象');
    expect(config.version).toBe(1);
    expect(config.head.skinTone).toBe('#C68B62');
    expect(config.head.hairStyle).toBe('short');
    expect(config.body.heightCm).toBe(178);
    expect(config.body.weightIndex).toBe(60);
    // 中性预设五官
    expect(config.head.eyes.size).toBe(100);
    expect(config.head.nose.width).toBe(50);
    expect(config.head.mouth.width).toBe(50);
    expect(config.name).toBe('估算形象');
  });
});
