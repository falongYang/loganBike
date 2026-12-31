import { describe, expect, it } from 'vitest';
import {
  RIDE_AUTO_DROPS_SPEED,
  RIDE_CAMERA_MODES,
  RIDE_CAMERA_TWEEN_DURATION,
  RIDE_FIRSTPERSON_FOV,
  RIDE_FIRSTPERSON_FOV_RAIN,
  RIDE_STUDIO_FOV,
  nextRideCameraMode,
  rideCameraModeFromIndex,
  rideCameraModeIndex,
  rideFirstPersonEyeOffset,
  rideFirstPersonPitchDeg,
} from '../src/bikeScene';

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
