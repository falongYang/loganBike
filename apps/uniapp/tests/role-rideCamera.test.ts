import { describe, expect, it } from 'vitest';
import {
  RIDE_AUTO_DROPS_SPEED,
  RIDE_CAMERA_MODES,
  RIDE_CAMERA_TWEEN_DURATION,
  RIDE_FIRSTPERSON_FOV,
  RIDE_FIRSTPERSON_FOV_RAIN,
  RIDE_FOLLOW_FOV_SPAN,
  RIDE_OVERTAKE_COOLDOWN,
  RIDE_OVERTAKE_DURATION,
  RIDE_OVERTAKE_MIN_SPEED,
  RIDE_OVERTAKE_POS,
  RIDE_STUDIO_FOV,
  frameSpec,
  nextRideCameraMode,
  rideCameraModeFromIndex,
  rideCameraModeIndex,
  rideFirstPersonEyeOffset,
  rideFirstPersonForwardCalibration,
  rideFirstPersonPitchDeg,
  rideFollowFov,
  rideOvertakeReturnFactor,
  riderHeadAnchorLocal,
  rideStemEndLocal,
} from '../src/lib/bikeScene';
import { FRAMES } from '../src/lib/catalog';

describe('ride camera state machine', () => {
  it('defines the three-state cycle order 跟随→前方→第一人称', () => {
    expect(RIDE_CAMERA_MODES).toEqual(['follow', 'front', 'firstPerson']);
    expect(RIDE_CAMERA_MODES.map((mode, index) => rideCameraModeIndex(mode))).toEqual([0, 1, 2]);
    expect(rideCameraModeFromIndex(0)).toBe('follow');
    expect(rideCameraModeFromIndex(1)).toBe('front');
    expect(rideCameraModeFromIndex(2)).toBe('firstPerson');
  });

  it('wraps negative and overflow indices back into range (C-key cycle)', () => {
    expect(rideCameraModeFromIndex(3)).toBe('follow');
    expect(rideCameraModeFromIndex(4)).toBe('front');
    expect(rideCameraModeFromIndex(-1)).toBe('firstPerson');
    expect(rideCameraModeFromIndex(-4)).toBe('firstPerson');
    expect(rideCameraModeFromIndex(-6)).toBe('follow');
    expect(rideCameraModeFromIndex(1.4)).toBe('front'); // Math.round(1.4)=1 → front
    expect(rideCameraModeFromIndex(1.6)).toBe('firstPerson'); // Math.round(1.6)=2
  });

  it('cycles every mode to its successor and wraps around', () => {
    expect(nextRideCameraMode('follow')).toBe('front');
    expect(nextRideCameraMode('front')).toBe('firstPerson');
    expect(nextRideCameraMode('firstPerson')).toBe('follow');
    let mode: (typeof RIDE_CAMERA_MODES)[number] = 'follow';
    for (let i = 0; i < 3; i += 1) mode = nextRideCameraMode(mode);
    expect(mode).toBe('follow');
  });

  it('keeps the tween duration and FOV constants on spec values', () => {
    expect(RIDE_CAMERA_TWEEN_DURATION).toBe(0.8); // 规格插值时长（与天气切换一致）
    expect(RIDE_FIRSTPERSON_FOV).toBe(72); // 规格第一人称 FOV
    expect(RIDE_FIRSTPERSON_FOV_RAIN).toBe(68); // 雨天收窄 4°
    expect(RIDE_STUDIO_FOV).toBe(40); // 跟随/前方沿用摄影棚 FOV
    expect(RIDE_AUTO_DROPS_SPEED).toBe(38); // >38km/h 自动切下把
  });
});

describe('first-person eye offset', () => {
  it('mirrors the side offset by handedness', () => {
    const right = rideFirstPersonEyeOffset('hoods', 'right');
    const left = rideFirstPersonEyeOffset('hoods', 'left');
    expect(right.side).toBeGreaterThan(0);
    expect(left.side).toBe(-right.side);
    expect(right.forward).toBe(left.forward);
    expect(right.up).toBe(left.up);
  });

  it('moves the eye forward and lower in the drops posture', () => {
    const hoods = rideFirstPersonEyeOffset('hoods', 'right');
    const drops = rideFirstPersonEyeOffset('drops', 'right');
    expect(drops.forward).toBeGreaterThan(hoods.forward);
    expect(drops.up).toBeLessThan(hoods.up);
  });
});

describe('first-person pitch', () => {
  it('tracks the road grade', () => {
    expect(rideFirstPersonPitchDeg(4, 0, 0, 1, false, false)).toBeCloseTo(1.6, 5);
    expect(rideFirstPersonPitchDeg(-6, 0, 0, 1, false, false)).toBeCloseTo(-2.4, 5);
  });

  it('adds sway and pedal bob on top of the grade', () => {
    const flat = rideFirstPersonPitchDeg(0, 0.5, 0, 1, false, false);
    const heavy = rideFirstPersonPitchDeg(0, 0.5, 1, 3, false, false);
    expect(flat).not.toBe(0);
    expect(heavy).not.toBe(flat);
    const noBob = rideFirstPersonPitchDeg(2, 0.9, 1, 3, false, true);
    expect(noBob).toBeCloseTo(0.8, 5); // reducedMotion / 补间目标：bob=0
  });

  it('amplifies the bob amplitude in the rain', () => {
    const dry = rideFirstPersonPitchDeg(0, 0.5, 1, 1, false, false);
    const wet = rideFirstPersonPitchDeg(0, 0.5, 1, 1, true, false);
    expect(Math.abs(wet)).toBeGreaterThan(Math.abs(dry));
  });
});

/* ===== 相机第二轮：AC-3.2 / AC-3.4 / AC-1.2 / AC-R.5 ===== */

describe('AC-3.2 speed-adaptive follow FOV', () => {
  const VMAX = 50;

  it('spans 40°→52° across 0→vmax (40 + v/vmax·12)', () => {
    expect(RIDE_FOLLOW_FOV_SPAN).toBe(12);
    expect(rideFollowFov(0, VMAX)).toBeCloseTo(40, 5);
    expect(rideFollowFov(VMAX / 4, VMAX)).toBeCloseTo(43, 5);
    expect(rideFollowFov(VMAX / 2, VMAX)).toBeCloseTo(46, 5);
    expect(rideFollowFov(VMAX, VMAX)).toBeCloseTo(52, 5);
    expect(RIDE_STUDIO_FOV).toBe(40); // 基准 FOV 不变
  });

  it('clamps speed outside [0, vmax] and rejects non-finite vmax', () => {
    expect(rideFollowFov(-10, VMAX)).toBeCloseTo(40, 5);
    expect(rideFollowFov(120, VMAX)).toBeCloseTo(52, 5);
    expect(rideFollowFov(30, 0)).toBeCloseTo(40, 5);
    expect(rideFollowFov(30, Number.NaN)).toBeCloseTo(40, 5);
  });

  it('keeps adjacent-frame FOV deltas ≤1° over a continuous ramp (10-frame sampling)', () => {
    // 模拟 0→vmax 连续加速：100 个采样点，相邻差必须 ≤1°（AC-3.2 阈值）。
    let prev = rideFollowFov(0, VMAX);
    for (let i = 1; i <= 100; i += 1) {
      const fov = rideFollowFov((i / 100) * VMAX, VMAX);
      expect(Math.abs(fov - prev)).toBeLessThanOrEqual(1);
      prev = fov;
    }
    // 急刹（16km/h/s，60fps 帧步长）同样连续。
    prev = rideFollowFov(VMAX, VMAX);
    for (let i = 1; i <= 100; i += 1) {
      const v = Math.max(0, VMAX - (i / 100) * 16 * (1 / 60) * 100);
      const fov = rideFollowFov(v, VMAX);
      expect(Math.abs(fov - prev)).toBeLessThanOrEqual(1);
      prev = fov;
    }
  });
});

describe('AC-1.2 first-person eye vs stemEnd (horizontal deviation ≤0.06m)', () => {
  // ≥2 款 stack/reach 不同的车架（catalog：tarmac-sl8 570/396、roubaix 601/388、allez-sprint）。
  const frameIds = ['logan-tarmac-sl8', 'logan-roubaix', 'logan-allez-sprint'];
  const heights = [150, 175, 195];

  it('uses catalog frames with differing stack/reach geometry', () => {
    const stacks = frameIds.map((id) => FRAMES.find((f) => f.id === id)?.geometry.stack);
    expect(stacks.every((s) => typeof s === 'number')).toBe(true);
    expect(new Set(stacks).size).toBeGreaterThanOrEqual(2);
  });

  for (const id of frameIds) {
    const spec = frameSpec(id);
    const stem = rideStemEndLocal(spec.headX);
    for (const posture of ['hoods', 'drops'] as const) {
      for (const heightCm of heights) {
        it(`${id} ${posture} @${heightCm}cm lands within 0.06m of stemEnd.x`, () => {
          const head = riderHeadAnchorLocal(spec.seatX, heightCm);
          const calibration = rideFirstPersonForwardCalibration(spec.headX, spec.seatX, heightCm);
          const offset = rideFirstPersonEyeOffset(posture, 'right', calibration);
          const eyeX = head.x + offset.forward;
          expect(Math.abs(eyeX - stem.x)).toBeLessThanOrEqual(0.06);
        });
      }
    }
  }

  it('moves the eye with frame geometry (eye.x differs across frames)', () => {
    const eyeXFor = (id: string, heightCm = 175): number => {
      const spec = frameSpec(id);
      const head = riderHeadAnchorLocal(spec.seatX, heightCm);
      const calibration = rideFirstPersonForwardCalibration(spec.headX, spec.seatX, heightCm);
      return head.x + rideFirstPersonEyeOffset('hoods', 'right', calibration).forward;
    };
    const a = eyeXFor('logan-tarmac-sl8');
    const b = eyeXFor('logan-allez-sprint'); // stemX 0.64 vs 0.615，差异最大的一对（实测见 frameSpec）
    expect(Math.abs(a - b)).toBeGreaterThan(0.01); // 视点随车架几何移动
    expect(a).toBeCloseTo(rideStemEndLocal(frameSpec('logan-tarmac-sl8').headX).x, 1);
  });

  it('calibration is monotone-consistent: posture base offsets stay inside the threshold', () => {
    expect(rideFirstPersonEyeOffset('drops', 'right').forward).toBe(0.05);
    expect(rideFirstPersonEyeOffset('hoods', 'right').forward).toBe(0.02);
  });
});

describe('AC-R.5 eye height vs rider height (150→195cm)', () => {
  const spec = frameSpec('logan-tarmac-sl8');

  const eyeYFor = (heightCm: number): number => {
    const head = riderHeadAnchorLocal(spec.seatX, heightCm);
    const offset = rideFirstPersonEyeOffset('hoods', 'right');
    return head.y + offset.up;
  };

  it('raises the eye monotonically with heightCm', () => {
    let prev = -Infinity;
    for (const cm of [150, 160, 165, 172, 175, 185, 190, 195]) {
      const eyeY = eyeYFor(cm);
      expect(eyeY).toBeGreaterThan(prev);
      prev = eyeY;
    }
  });

  it('moves the eye up by ≥0.15m from 150→195cm', () => {
    expect(eyeYFor(195) - eyeYFor(150)).toBeGreaterThanOrEqual(0.15);
  });

  it('keeps the eye clear of the handlebar at both extremes (no clip into bars)', () => {
    // stemEnd.y = 1.34；视点须保持在把横上方 ≥0.1m。
    expect(eyeYFor(150)).toBeGreaterThan(1.34 + 0.1);
    expect(eyeYFor(195)).toBeGreaterThan(1.34 + 0.1);
  });
});

describe('AC-3.4 overtake shot constants and return easing', () => {
  it('defines spec trigger/position/duration/cooldown values', () => {
    expect(RIDE_OVERTAKE_MIN_SPEED).toBe(35);
    expect(RIDE_OVERTAKE_DURATION).toBe(1.2);
    expect(RIDE_OVERTAKE_COOLDOWN).toBe(20);
    expect(RIDE_OVERTAKE_POS).toEqual({ x: -1.2, y: 1.2, z: 6.5 });
  });

  it('eases back to the follow position via smoothstep (monotone 0→1)', () => {
    expect(rideOvertakeReturnFactor(0)).toBe(0);
    expect(rideOvertakeReturnFactor(0.5)).toBeCloseTo(0.5, 5);
    expect(rideOvertakeReturnFactor(1)).toBe(1);
    let prev = -Infinity;
    for (let i = 0; i <= 20; i += 1) {
      const factor = rideOvertakeReturnFactor(i / 20);
      expect(factor).toBeGreaterThanOrEqual(prev);
      prev = factor;
    }
    expect(rideOvertakeReturnFactor(-0.5)).toBe(0); // clamp
    expect(rideOvertakeReturnFactor(1.5)).toBe(1);
  });
});
