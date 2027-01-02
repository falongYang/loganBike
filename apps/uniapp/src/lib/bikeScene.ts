// ported from ../../src/bikeScene.ts — 契约、数据与口径逐字保持不变（uni-app H5 适配仅调整 import 位置，未改动任何逻辑）
// @ts-ignore -- the installed three build ships runtime modules without bundled declarations.
import * as THREE from 'three';
// @ts-ignore -- addon declarations are provided by @types/three when present in the host project.
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
// @ts-ignore -- procedural studio environment, no network assets.
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
// @ts-ignore -- rounded primitives replace bare boxes on small parts.
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type {
  AvatarConfig,
  BikeController,
  BuildState,
  PaintConfig,
  RiderAnchor,
  RiderAnchorName,
  RideCameraMode,
  RideInput,
  RidePosture,
  RiderHandedness,
  RideTelemetry,
  RiderViewPrefs,
  StudioFocusPart,
  ViewMode,
} from './types';
import { computeSummary } from './store';
import { WHEELSETS, findComputer, findHandlebar, findMount } from './catalog';
import { computeWeatherPhysics } from '../features/weatherPhysics';
import { makeAvatarConfig, normalizeAvatarConfig } from './avatar';

type Rgb = [number, number, number];

interface WheelSpec {
  depth: number;
  wave: boolean;
  bladed: boolean;
  width: number;
}

interface GroupSpec {
  teeth: number;
  sprockets: number;
  color: string;
  roughness: number;
  metalness: number;
  onePiece: boolean;
}

interface FrameSpec {
  down: number;
  top: number;
  seat: number;
  head: number;
  fork: number;
  aero: boolean;
  headX: number;
  seatX: number;
}

interface Assembly {
  group: THREE.Group;
  base: THREE.Vector3;
  exploded: THREE.Vector3;
}

interface CameraTween {
  fromPos: THREE.Vector3;
  toPos: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toTarget: THREE.Vector3;
  elapsed: number;
  duration: number;
}

interface RideCamTween {
  fromPos: THREE.Vector3;
  toPos: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toTarget: THREE.Vector3;
  fromFov: number;
  toFov: number;
  elapsed: number;
  duration: number;
}

interface RideSpec {
  vmax: number;
  acc: number;
}

function rideSpec(id: string): RideSpec {
  const key = id.toLowerCase();
  if (/red|axs|sram/.test(key)) return { vmax: 52, acc: 1.15 };
  if (/dura|ace/.test(key)) return { vmax: 50, acc: 1.1 };
  if (/ultegra/.test(key)) return { vmax: 46, acc: 1.0 };
  if (/105/.test(key)) return { vmax: 42, acc: 0.9 };
  const h = hashId(key);
  return { vmax: 42 + (h % 10), acc: 0.9 + (h % 3) * 0.1 };
}

/* ===== 需求7：三态骑行相机纯函数（导出供单测与 UI 循环切换复用） ===== */

export const RIDE_CAMERA_MODES: readonly RideCameraMode[] = ['follow', 'front', 'firstPerson'];
export const RIDE_FIRSTPERSON_FOV = 72;
export const RIDE_FIRSTPERSON_FOV_RAIN = 68;
export const RIDE_STUDIO_FOV = 40;
export const RIDE_CAMERA_TWEEN_DURATION = 0.8;
export const RIDE_AUTO_DROPS_SPEED = 38;

/* ===== 相机第二轮（AC-3.2 / AC-3.4 / AC-1.2 / AC-R.5）：纯函数与常量 ===== */

/** 跟随视角速度自适应 FOV 跨度：40° + (v/vmax)·12° → 52°（规格 §2.2）。 */
export const RIDE_FOLLOW_FOV_SPAN = 12;

/** 超车镜头（AC-3.4）：触发速度阈值 / 机位 / 回位时长 / 冷却。 */
export const RIDE_OVERTAKE_MIN_SPEED = 35;
export const RIDE_OVERTAKE_POS = { x: -1.2, y: 1.2, z: 6.5 };
export const RIDE_OVERTAKE_DURATION = 1.2;
export const RIDE_OVERTAKE_COOLDOWN = 20;

/** 跟随视角速度自适应 FOV：v 连续变化时输出连续，无单帧跳变（AC-3.2）。 */
export function rideFollowFov(speed: number, vmax: number): number {
  if (!(vmax > 0) || !Number.isFinite(speed) || !Number.isFinite(vmax)) return RIDE_STUDIO_FOV;
  return RIDE_STUDIO_FOV + THREE.MathUtils.clamp(speed / vmax, 0, 1) * RIDE_FOLLOW_FOV_SPAN;
}

/** 超车镜头回位缓动：smoothstep，t=0 在超车机位、t=1 回到常规跟拍位（AC-3.4）。 */
export function rideOvertakeReturnFactor(t: number): number {
  const x = THREE.MathUtils.clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/** 标准车架 stemEnd（bike 局部系，对齐 cockpit 构建 headTop.x+0.15 = headX+0.08）。 */
export function rideStemEndLocal(headX: number): { x: number; y: number } {
  return { x: headX + 0.08, y: 1.34 };
}

/**
 * 骑手头部锚点（bike 局部系）——buildRider 的 headCenter 同源公式（单一真值源）：
 * hip=(seatX-0.02, 1.5, 0)，竖直分量随 s² 缩放（AC-R.5：150→195cm 眼高差 ≥0.15m）。
 */
export function riderHeadAnchorLocal(seatX: number, heightCm: number): { x: number; y: number } {
  const s = heightCm / 175;
  const sv = s * s;
  return { x: seatX - 0.02 + 0.6 * s, y: 1.5 + (0.13 + 0.21) * sv };
}

/**
 * 第一人称前向校准（AC-1.2）：使 eye.x = stemEnd.x + 姿态基偏移，
 * 对任意车架几何（frameSpec.headX/seatX）与身高成立。
 */
export function rideFirstPersonForwardCalibration(headX: number, seatX: number, heightCm: number): number {
  return rideStemEndLocal(headX).x - riderHeadAnchorLocal(seatX, heightCm).x;
}

export function rideCameraModeIndex(mode: RideCameraMode): number {
  return RIDE_CAMERA_MODES.indexOf(mode);
}

/** 兼容层：setRideCamera(i) 的 0/1/2 → 模式；越界取模循环。 */
export function rideCameraModeFromIndex(i: number): RideCameraMode {
  const idx = ((Math.round(i) % RIDE_CAMERA_MODES.length) + RIDE_CAMERA_MODES.length) % RIDE_CAMERA_MODES.length;
  return RIDE_CAMERA_MODES[idx] ?? 'follow';
}

/** C 键循环：follow → front → firstPerson → follow。 */
export function nextRideCameraMode(mode: RideCameraMode): RideCameraMode {
  return rideCameraModeFromIndex(rideCameraModeIndex(mode) + 1);
}

export interface RideFirstPersonEyeOffset {
  forward: number;
  up: number;
  side: number;
}

/**
 * 第一人称视点相对骑手头部锚点的偏移（bike 局部系，+X 前向）；handedness 镜像横向偏移。
 * forwardCalibration（AC-1.2）：由车架几何换算的前向校准量，使视点水平落在 stemEnd ±0.06m 内；
 * 姿态基偏移 drops 0.05 / hoods 0.02（≤0.06 阈值内），缺省 0 保持纯偏移语义。
 */
export function rideFirstPersonEyeOffset(posture: RidePosture, handedness: RiderHandedness, forwardCalibration = 0): RideFirstPersonEyeOffset {
  const side = handedness === 'right' ? 0.05 : -0.05;
  const forwardBase = posture === 'drops' ? 0.05 : 0.02;
  return posture === 'drops'
    ? { forward: forwardCalibration + forwardBase, up: -0.05, side }
    : { forward: forwardCalibration + forwardBase, up: -0.02, side };
}

/**
 * 第一人称俯仰角（度）：pitch = grade·0.4° + bob；
 * bob = sin(rideSway·2)·0.6°·swayFactor + 0.25°·sin(pedal)，雨 ×1.4；
 * reducedMotion（或补间期静态目标）只保留坡度项。
 */
export function rideFirstPersonPitchDeg(
  gradeDeg: number,
  rideSway: number,
  pedalSin: number,
  swayFactor: number,
  rain: boolean,
  reducedMotion: boolean,
): number {
  const bob = reducedMotion ? 0 : (Math.sin(rideSway * 2) * 0.6 * swayFactor + 0.25 * pedalSin) * (rain ? 1.4 : 1);
  return gradeDeg * 0.4 + bob;
}

function emptyTelemetry(): RideTelemetry {
  return {
    speed: 0,
    cadence: 0,
    power: 0,
    time: 0,
    dist: 0,
    energy: 100,
    hr: 98,
    gap: 4.6,
    state: '准 备',
    rank: 9,
    riders: 12,
    grade: 0,
    camera: 0,
    drafting: false,
  };
}

const DEFAULT_STATE: BuildState = {
  frameId: 'tarmac-sl8',
  frontWheelId: 'zipp-454-nsw',
  rearWheelId: 'max-50',
  groupsetId: 'sram-red-axs',
  paint: {
    primary: '#e9e7e2',
    secondary: '#1f2e4a',
    accent: '#e0342b',
    logo: '#ffffff',
    activeZone: 'primary',
    material: 'solid',
    finish: 'gloss',
    splitMode: 'single',
    gradient: 35,
    split1: 45,
    split2: 75,
    angle1: 0,
    angle2: 0,
  },
};

const REAR_AXLE = new THREE.Vector3(-1.02, 0.69, 0);
const FRONT_AXLE = new THREE.Vector3(1.02, 0.69, 0);
const BB = new THREE.Vector3(-0.26, 0.36, 0);
const UP = new THREE.Vector3(0, 1, 0);

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x < edge0 ? 0 : 1;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

function normalizeHex(value: string, fallback: string): string {
  const raw = value.trim();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(raw)) return raw;
  return fallback;
}

function hexRgb(value: string): Rgb {
  let h = normalizeHex(value, '#e9e7e2').slice(1);
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

/** 车架几何规格（导出供 AC-1.2/AC-R.5 单测构造标准车架几何）。 */
export function frameSpec(id: string): FrameSpec {
  const key = id.toLowerCase();
  const h = hashId(key);
  const aero = /aero|sl8|tarmac|madone|propel|venge|foil/.test(key);
  const endurance = /endurance|roubaix|defy|addict|comfort/.test(key);
  const variant = h % 3;
  return {
    down: aero ? 0.064 : endurance ? 0.046 : 0.052,
    top: aero ? 0.040 : endurance ? 0.032 : 0.035,
    seat: aero ? 0.046 : endurance ? 0.034 : 0.038,
    head: aero ? 0.058 : 0.048,
    fork: aero ? 0.034 : 0.028,
    aero,
    headX: 0.56 + (variant - 1) * 0.025 + (endurance ? 0.03 : 0),
    seatX: -0.43 + (variant - 1) * 0.02,
  };
}

function wheelSpec(id: string): WheelSpec {
  const key = id.toLowerCase();
  const h = hashId(key);
  let depth = 28 + (h % 34);
  let wave = false;
  let bladed = h % 2 === 0;
  let width = 0.032;
  if (/454|nsw/.test(key)) {
    depth = 58;
    wave = true;
    bladed = true;
    width = 0.030;
  } else if (/max-?50|bora|ultra/.test(key)) {
    depth = 50;
    bladed = true;
  } else if (/enve|ses/.test(key)) {
    depth = 47;
    wave = true;
  } else if (/vision|metron|60/.test(key)) {
    depth = 60;
    bladed = true;
    width = 0.028;
  } else if (/novatec|r6|40/.test(key)) {
    depth = 40;
  } else if (/dt|arc|30|low/.test(key)) {
    depth = 30;
    width = 0.036;
  }
  return { depth: clamp(depth, 20, 70), wave, bladed, width };
}

function groupSpec(id: string): GroupSpec {
  const key = id.toLowerCase();
  if (/red|axs|sram/.test(key)) {
    return { teeth: 52, sprockets: 12, color: '#2b2b30', roughness: 0.32, metalness: 0.72, onePiece: true };
  }
  if (/dura|ace|9270|9250/.test(key)) {
    return { teeth: 54, sprockets: 12, color: '#c9ccd1', roughness: 0.22, metalness: 0.9, onePiece: false };
  }
  if (/ultegra|8170|8150/.test(key)) {
    return { teeth: 52, sprockets: 12, color: '#8f939a', roughness: 0.3, metalness: 0.82, onePiece: false };
  }
  if (/105|7170|7120/.test(key)) {
    return { teeth: 50, sprockets: 12, color: '#3a3d42', roughness: 0.42, metalness: 0.68, onePiece: false };
  }
  const h = hashId(key);
  return {
    teeth: 48 + (h % 8),
    sprockets: 11 + (h % 2),
    color: h % 2 ? '#7f838a' : '#33363b',
    roughness: 0.34,
    metalness: 0.78,
    onePiece: h % 3 === 0,
  };
}

function paintSignature(paint: PaintConfig): string {
  return [
    paint.primary,
    paint.secondary,
    paint.accent,
    paint.logo,
    paint.material,
    paint.finish,
    paint.splitMode,
    paint.gradient,
    paint.split1,
    paint.split2,
    paint.angle1,
    paint.angle2,
  ].join('|');
}

function remapFrameUv(geometry: THREE.BufferGeometry): void {
  const pos = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  if (!pos || !uv) return;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, clamp((x + 1.25) / 2.5, 0, 1), clamp((y - 0.15) / 1.35, 0, 1));
  }
  uv.needsUpdate = true;
}

function bakedTube(
  parent: THREE.Group,
  a: THREE.Vector3,
  b: THREE.Vector3,
  radiusA: number,
  radiusB: number,
  material: THREE.Material,
  aero: boolean,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const length = dir.length();
  // Aero tubes get a real Kamm-tail section (round leading edge + truncated tail)
  // instead of a squashed ellipse; plain tubes keep a cylinder at 48 radial segments.
  const geometry = aero
    ? aeroTubeGeometry(length, radiusA, radiusB)
    : new THREE.CylinderGeometry(radiusB, radiusA, length, 48, 1, false);
  const quat = new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize());
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5),
    quat,
    new THREE.Vector3(1, 1, 1),
  );
  geometry.applyMatrix4(matrix);
  remapFrameUv(geometry);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function aeroTubeGeometry(length: number, radiusA: number, radiusB: number): THREE.ExtrudeGeometry {
  // Kamm-tail cross section: lateral width kept from the previous 1.35 z-scale so
  // tube bulk is unchanged, tail truncated instead of elliptical.
  const rMax = Math.max(radiusA, radiusB);
  const width = rMax * 1.35;
  const tailX = -rMax * 1.15;
  const tailHalf = width * 0.4;
  const shape = new THREE.Shape();
  shape.absarc(0, 0, width, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(tailX, tailHalf);
  shape.lineTo(tailX, -tailHalf);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: false,
    curveSegments: 24,
    steps: 1,
  });
  geometry.translate(0, 0, -length / 2);
  geometry.rotateX(-Math.PI / 2);
  // Vertex-level taper along the extrusion axis (local Y): b-end gets radiusB.
  const pos = geometry.getAttribute('position');
  for (let i = 0; i < pos.count; i += 1) {
    const t = (pos.getY(i) + length / 2) / length;
    const factor = (radiusA + (radiusB - radiusA) * t) / rMax;
    pos.setX(i, pos.getX(i) * factor);
    pos.setZ(i, pos.getZ(i) * factor);
  }
  pos.needsUpdate = true;
  return geometry;
}
function bakedCurve(
  parent: THREE.Group,
  points: THREE.Vector3[],
  radius: number,
  material: THREE.Material,
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const geometry = new THREE.TubeGeometry(curve, 32, radius, 14, false);
  remapFrameUv(geometry);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function tubeBetween(
  parent: THREE.Group,
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  material: THREE.Material,
  segments = 16,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const geometry = new THREE.CylinderGeometry(radius, radius, dir.length(), segments, 1);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function zCylinder(
  parent: THREE.Group,
  radius: number,
  length: number,
  x: number,
  y: number,
  z: number,
  material: THREE.Material,
  segments = 24,
): THREE.Mesh {
  const geometry = new THREE.CylinderGeometry(radius, radius, length, segments, 1);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function box(
  parent: THREE.Group,
  size: [number, number, number],
  position: [number, number, number],
  material: THREE.Material,
  rotationZ = 0,
): THREE.Mesh {
  // Rounded corners on every small part; radius clamped to the thinnest dimension.
  const radius = Math.min(0.006, Math.min(...size) * 0.4);
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(size[0], size[1], size[2], 2, radius), material);
  mesh.position.set(...position);
  mesh.rotation.z = rotationZ;
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function roundedJoint(
  parent: THREE.Group,
  center: THREE.Vector3,
  radius: number,
  material: THREE.Material,
): THREE.Mesh {
  // Rounded lug filling tube junctions so the weld seams do not read as a hard
  // black crease where aero and round tubes meet.
  const lug = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 16), material);
  lug.position.copy(center);
  lug.castShadow = true;
  lug.receiveShadow = true;
  parent.add(lug);
  return lug;
}

function gearGeometry(
  teeth: number,
  outer: number,
  inner: number,
  thickness: number,
): THREE.ExtrudeGeometry {
  // Involute approximation with a 20° pressure angle: outer = addendum radius,
  // pitch radius rp = outer * N / (N + 2), module m = 2 * outer / (N + 2) and
  // root radius rf = rp - 1.25 m. Each flank samples the involute inv(r) =
  // tan(alpha) - alpha from the root (base circle when undercut) to the tip,
  // with a rounded tip land and root arc, so teeth reflect smoothly instead of
  // sparkling like a polyline sawtooth.
  const pressure = (20 * Math.PI) / 180;
  const pitchRadius = (outer * teeth) / (teeth + 2);
  const module = (2 * outer) / (teeth + 2);
  const rootRadius = Math.max(inner + 0.0015, pitchRadius - 1.25 * module);
  const baseRadius = pitchRadius * Math.cos(pressure);
  const halfPitch = Math.PI / (2 * teeth);
  const invPitch = Math.tan(pressure) - pressure;
  const halfAngleAt = (radius: number): number => {
    const ratio = Math.min(1, baseRadius / Math.max(radius, 1e-6));
    const alpha = Math.acos(ratio);
    const involute = Math.tan(alpha) - alpha;
    return Math.max(0.0005, halfPitch + invPitch - involute);
  };
  const flankSamples = 4;
  const tipSamples = 2;
  const rootSamples = 3;
  const shape = new THREE.Shape();
  let first = true;
  const addPoint = (angle: number, radius: number): void => {
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (first) {
      shape.moveTo(x, y);
      first = false;
    } else {
      shape.lineTo(x, y);
    }
  };
  const pitchStep = (Math.PI * 2) / teeth;
  const tipHalf = halfAngleAt(outer);
  const rootHalf = halfAngleAt(rootRadius);
  for (let i = 0; i < teeth; i += 1) {
    const center = i * pitchStep;
    for (let j = 0; j < flankSamples; j += 1) {
      const radius = rootRadius + (outer - rootRadius) * (j / (flankSamples - 1));
      addPoint(center - halfAngleAt(radius), radius);
    }
    for (let j = 1; j <= tipSamples; j += 1) {
      addPoint(center - tipHalf + (2 * tipHalf * j) / (tipSamples + 1), outer);
    }
    for (let j = flankSamples - 1; j >= 0; j -= 1) {
      const radius = rootRadius + (outer - rootRadius) * (j / (flankSamples - 1));
      addPoint(center + halfAngleAt(radius), radius);
    }
    const rootStart = center + rootHalf;
    const gapMid = center + Math.PI / teeth;
    for (let j = 1; j <= rootSamples; j += 1) {
      addPoint(rootStart + ((gapMid - rootStart) * j) / (rootSamples + 1), rootRadius);
    }
  }
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, inner, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.0008,
    bevelSize: 0.0006,
    bevelSegments: 2,
    curveSegments: 24,
  });
  geometry.translate(0, 0, -thickness / 2);
  return geometry;
}

function rotorGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 0.16, 0, Math.PI * 2, false);
  const center = new THREE.Path();
  center.absarc(0, 0, 0.105, 0, Math.PI * 2, true);
  shape.holes.push(center);
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2;
    const hole = new THREE.Path();
    hole.absarc(Math.cos(angle) * 0.132, Math.sin(angle) * 0.132, 0.012, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.0035,
    bevelEnabled: false,
    curveSegments: 48,
  });
  geometry.translate(0, 0, -0.00175);
  return geometry;
}

function rimGeometry(spec: WheelSpec): THREE.ExtrudeGeometry {
  const outerBase = 0.646;
  const depth = spec.depth / 1000;
  const shape = new THREE.Shape();
  const hole = new THREE.Path();
  const segments = 160;
  const amplitude = spec.wave ? 0.011 : 0;
  for (let i = 0; i <= segments; i += 1) {
    const angle = (i / segments) * Math.PI * 2;
    const wave = amplitude * Math.sin(angle * 8);
    const outer = outerBase + wave;
    const x = Math.cos(angle) * outer;
    const y = Math.sin(angle) * outer;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  for (let i = segments; i >= 0; i -= 1) {
    const angle = (i / segments) * Math.PI * 2;
    const wave = amplitude * Math.sin(angle * 8);
    const inner = outerBase + wave - depth;
    const x = Math.cos(angle) * inner;
    const y = Math.sin(angle) * inner;
    if (i === segments) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  hole.closePath();
  shape.holes.push(hole);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: spec.width,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.0025,
    bevelSegments: 3,
    curveSegments: 16,
  });
  geometry.translate(0, 0, -spec.width / 2);
  return geometry;
}

function disposeGroup(group: THREE.Group): void {
  const geometries = new Set<THREE.BufferGeometry>();
  group.traverse((object: THREE.Object3D) => {
    const mesh = object as THREE.Mesh;
    if (mesh.geometry) geometries.add(mesh.geometry);
    const instanced = object as THREE.InstancedMesh;
    if (instanced.isInstancedMesh) instanced.dispose();
  });
  geometries.forEach((geometry) => geometry.dispose());
  group.clear();
}

function makePaintTexture(): {
  texture: THREE.CanvasTexture;
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  // 512 vertical samples over the 1.35 world span: kills gradient banding (audit T16).
  canvas.height = 512;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('2D canvas is required for procedural paint.');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return { texture, canvas, context };
}

function cracklePolylines(width: number, height: number): Array<Array<[number, number]>> {
  // Deterministic stroke generator shared by the color pass and the bump pass so
  // both maps stay aligned.
  const strokes: Array<Array<[number, number]>> = [];
  let seed = 1234567;
  const random = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 110; i += 1) {
    let x = random() * width;
    let y = random() * height;
    const line: Array<[number, number]> = [[x, y]];
    const steps = 3 + Math.floor(random() * 4);
    for (let s = 0; s < steps; s += 1) {
      x += (random() - 0.5) * 46;
      y += (random() - 0.5) * 30;
      line.push([x, y]);
    }
    strokes.push(line);
  }
  return strokes;
}

function strokePolylines(
  context: CanvasRenderingContext2D,
  strokes: Array<Array<[number, number]>>,
  styleFor: (index: number) => string,
): void {
  strokes.forEach((line, index) => {
    context.beginPath();
    line.forEach(([x, y], j) => {
      if (j === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.strokeStyle = styleFor(index);
    context.stroke();
  });
}

function drawPaint(
  context: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  paint: PaintConfig,
): void {
  const width = canvas.width;
  const height = canvas.height;
  const primary = hexRgb(paint.primary);
  const secondary = hexRgb(paint.secondary);
  const accent = hexRgb(paint.accent);
  const gradient = clamp(paint.gradient, 0, 100) / 100;
  const blend = 0.03 + gradient * 0.4;
  const b1 = clamp(paint.split1, 0, 100) / 100;
  const b2 = clamp(paint.split2, 0, 100) / 100;
  const low = Math.min(b1, b2);
  const high = Math.max(b1, b2);
  const angle1 = (clamp(paint.angle1, -80, 80) * Math.PI) / 180;
  const angle2 = (clamp(paint.angle2, -80, 80) * Math.PI) / 180;
  // world-X span 2.5, world-Y span 1.35 -> keep shear angle true to world space
  const shear = 1.35 / 2.5;
  const image = context.createImageData(width, height);
  const data = image.data;
  for (let y = 0; y < height; y += 1) {
    const v = y / (height - 1);
    for (let x = 0; x < width; x += 1) {
      const u = x / (width - 1);
      let color: Rgb;
      if (paint.splitMode === 'single') {
        color = primary;
      } else if (paint.splitMode === 'dual') {
        const p = u + Math.tan(angle1) * (v - 0.5) * shear;
        color = mixRgb(primary, secondary, smoothstep(b1 - blend, b1 + blend, p));
      } else {
        const p1 = u + Math.tan(angle1) * (v - 0.5) * shear;
        const p2 = u + Math.tan(angle2) * (v - 0.5) * shear;
        const first = mixRgb(primary, secondary, smoothstep(low - blend, low + blend, p1));
        color = mixRgb(first, accent, smoothstep(high - blend, high + blend, p2));
      }
      if (paint.material === 'chameleon') {
        const shift = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 + v * Math.PI * 1.5);
        const hueColor = mixRgb(secondary, accent, shift);
        color = mixRgb(color, hueColor, 0.38);
      }
      const index = (y * width + x) * 4;
      data[index] = color[0];
      data[index + 1] = color[1];
      data[index + 2] = color[2];
      data[index + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  if (paint.material === 'crackle') {
    context.lineWidth = 1;
    strokePolylines(context, cracklePolylines(width, height), (i) =>
      i % 2 === 0 ? 'rgba(255,255,255,0.26)' : 'rgba(0,0,0,0.22)');
  }
}

function makeGrayCanvasTexture(width: number, height: number): {
  texture: THREE.CanvasTexture;
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('2D canvas is required for procedural surface maps.');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return { texture, canvas, context };
}

// Independent paint bump/roughness sources: the color map must never double as a
// bumpMap (audit T3 — fake relief along paint-split boundaries).
function makePaintSurfaceMaps(): {
  bump: THREE.CanvasTexture;
  bumpCanvas: HTMLCanvasElement;
  bumpContext: CanvasRenderingContext2D;
  roughness: THREE.CanvasTexture;
} {
  const bump = makeGrayCanvasTexture(1024, 512);
  const roughness = makeGrayCanvasTexture(512, 512);
  const rContext = roughness.context;
  // Orange-peel micro noise on the roughness map (data texture, no color cast).
  rContext.fillStyle = '#e8e8e8';
  rContext.fillRect(0, 0, 512, 512);
  let rSeed = 424242;
  const rRandom = (): number => {
    rSeed = (Math.imul(rSeed, 1664525) + 1013904223) >>> 0;
    return rSeed / 4294967296;
  };
  for (let i = 0; i < 9000; i += 1) {
    const x = rRandom() * 512;
    const y = rRandom() * 512;
    const d = 1 + rRandom() * 2;
    rContext.fillStyle = rRandom() > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(30,30,30,0.10)';
    rContext.fillRect(x, y, d, d);
  }
  return {
    bump: bump.texture,
    bumpCanvas: bump.canvas,
    bumpContext: bump.context,
    roughness: roughness.texture,
  };
}

function drawPaintBump(
  context: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  material: PaintConfig['material'],
): void {
  context.fillStyle = '#808080';
  context.fillRect(0, 0, canvas.width, canvas.height);
  if (material === 'crackle') {
    context.lineWidth = 2;
    strokePolylines(context, cracklePolylines(canvas.width, canvas.height), () => 'rgba(255,255,255,0.85)');
  } else {
    // Faint orange-peel speckle so flanks still catch light without fake relief
    // at paint-split boundaries.
    let seed = 97531;
    const random = (): number => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 6000; i += 1) {
      const x = random() * canvas.width;
      const y = random() * canvas.height;
      context.fillStyle = random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
      context.fillRect(x, y, 1, 1);
    }
  }
}

function makeLogoTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  // 2x supersampled: 1024x192 backing store, drawing coords in the 512x96 space.
  canvas.width = 1024;
  canvas.height = 192;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('2D canvas is required for procedural decals.');
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.scale(2, 2);
  context.fillStyle = '#ffffff';
  context.font = '700 64px system-ui, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('LOGAN', 256, 48);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

function makeRadialTexture(inner: string, outer: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('2D canvas is required for studio backdrop.');
  const gradient = context.createRadialGradient(256, 220, 20, 256, 256, 360);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(1, outer);
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function makeContactTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  // 512x256 source for the 3.6x1.4 ground plane: sharp contact-shadow edges (audit T2).
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('2D canvas is required for contact shadow.');
  const gradient = context.createRadialGradient(256, 128, 10, 256, 128, 244);
  gradient.addColorStop(0, 'rgba(0,0,0,0.7)');
  gradient.addColorStop(0.6, 'rgba(0,0,0,0.28)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function makeBrushedRoughnessTexture(): THREE.CanvasTexture {
  // 1px circumferential streaks as a roughness map: directional brushed metal
  // without any external asset (spec 3.2 route B, group 2).
  const { texture, context } = makeGrayCanvasTexture(512, 512);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  context.fillStyle = '#e2e2e2';
  context.fillRect(0, 0, 512, 512);
  let seed = 24680;
  const random = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let y = 0; y < 512; y += 1) {
    const alpha = 0.02 + random() * 0.07;
    context.fillStyle = random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(25,25,25,${alpha})`;
    context.fillRect(0, y, 512, 1);
  }
  return texture;
}

function makeSparkleNormalTexture(): THREE.CanvasTexture {
  // V2 metallic 闪点：程序化高频噪点法线（无外部资源），旋转视角时高光颗粒流动
  const size = 256;
  const entry = makeGrayCanvasTexture(size, size);
  const texture = entry.texture;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  let seed = 97531;
  const random = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const ctx = entry.context;
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (random() - 0.5) * 1.6;
      const dy = (random() - 0.5) * 1.6;
      const len = Math.hypot(dx, dy, 1);
      const off = (y * size + x) * 4;
      image.data[off] = Math.round(((dx / len) * 0.5 + 0.5) * 255);
      image.data[off + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      image.data[off + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      image.data[off + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  texture.needsUpdate = true;
  texture.repeat.set(10, 10);
  texture.anisotropy = 8;
  return texture;
}

function makeCarbonTextures(): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  // 2x2 twill weave cells with diagonal gradients + fiber strands (spec 3.2 route B, group 3).
  const size = 512;
  const unit = 32;
  const colorMap = makeGrayCanvasTexture(size, size);
  colorMap.texture.colorSpace = THREE.SRGBColorSpace;
  const roughMap = makeGrayCanvasTexture(size, size);
  for (const entry of [colorMap, roughMap]) {
    entry.texture.wrapS = THREE.RepeatWrapping;
    entry.texture.wrapT = THREE.RepeatWrapping;
  }
  const cContext = colorMap.context;
  const rContext = roughMap.context;
  for (let gy = 0; gy < size / unit; gy += 1) {
    for (let gx = 0; gx < size / unit; gx += 1) {
      const over = (gx + gy) % 2 === 0;
      const x = gx * unit;
      const y = gy * unit;
      const grad = cContext.createLinearGradient(x, y, x + unit, y + unit);
      grad.addColorStop(0, over ? '#2b2b33' : '#101014');
      grad.addColorStop(0.5, over ? '#1d1d24' : '#1c1c22');
      grad.addColorStop(1, over ? '#101014' : '#2b2b33');
      cContext.fillStyle = grad;
      cContext.fillRect(x, y, unit, unit);
      cContext.globalAlpha = 0.18;
      cContext.strokeStyle = over ? '#3a3a44' : '#26262e';
      cContext.lineWidth = 1;
      for (let f = 2; f < unit; f += 3) {
        cContext.beginPath();
        if (over) {
          cContext.moveTo(x, y + f);
          cContext.lineTo(x + unit, y + f);
        } else {
          cContext.moveTo(x + f, y);
          cContext.lineTo(x + f, y + unit);
        }
        cContext.stroke();
      }
      cContext.globalAlpha = 1;
      rContext.fillStyle = over ? '#ebebeb' : '#969696';
      rContext.fillRect(x, y, unit, unit);
    }
  }
  return { map: colorMap.texture, roughnessMap: roughMap.texture };
}

function makeAsphaltTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  // Grain speckle + wheel-track polish bands + a height-derived tangent-space
  // normal map (spec 3.2 route B, group 4).
  const size = 512;
  const colorMap = makeGrayCanvasTexture(size, size);
  colorMap.texture.colorSpace = THREE.SRGBColorSpace;
  const roughMap = makeGrayCanvasTexture(size, size);
  const normalEntry = makeGrayCanvasTexture(size, size);
  for (const entry of [colorMap, roughMap, normalEntry]) {
    entry.texture.wrapS = THREE.RepeatWrapping;
    entry.texture.wrapT = THREE.RepeatWrapping;
  }
  let seed = 13579;
  const random = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const cContext = colorMap.context;
  cContext.fillStyle = '#3f4246';
  cContext.fillRect(0, 0, size, size);
  const rContext = roughMap.context;
  // Polished center band (rough ~0.75) vs worn edges (rough ~0.95).
  rContext.fillStyle = '#e6e6e6';
  rContext.fillRect(0, 0, size, size);
  rContext.fillStyle = '#c0c0c0';
  rContext.fillRect(size * 0.3, 0, size * 0.4, size);
  // Height field (0..1): lower in the polished wheel tracks, grain pebbles punch
  // small aggregate bumps so the asphalt catches raking light.
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const inTrack = x >= size * 0.3 && x < size * 0.7;
      height[y * size + x] = inTrack ? 0.42 : 0.55;
    }
  }
  for (let i = 0; i < 14000; i += 1) {
    const x = random() * size;
    const y = random() * size;
    const d = 1 + random() * 2;
    const shade = random();
    cContext.fillStyle = shade > 0.5 ? 'rgba(210,214,220,0.12)' : 'rgba(15,16,18,0.14)';
    cContext.fillRect(x, y, d, d);
    rContext.fillStyle = shade > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(20,20,20,0.10)';
    rContext.fillRect(x, y, d, d);
    const delta = shade > 0.5 ? 0.3 : -0.24;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const span = Math.max(1, Math.ceil(d));
    for (let gy = 0; gy < span; gy += 1) {
      for (let gx = 0; gx < span; gx += 1) {
        const px = (ix + gx) % size;
        const py = (iy + gy) % size;
        height[py * size + px] = Math.min(1, Math.max(0, height[py * size + px] + delta));
      }
    }
  }
  const nContext = normalEntry.context;
  const image = nContext.createImageData(size, size);
  const strength = 3.2;
  const sampleHeight = (x: number, y: number): number =>
    height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (sampleHeight(x - 1, y) - sampleHeight(x + 1, y)) * strength;
      const dy = (sampleHeight(x, y - 1) - sampleHeight(x, y + 1)) * strength;
      const length = Math.hypot(dx, dy, 1);
      const offset = (y * size + x) * 4;
      image.data[offset] = Math.round(((dx / length) * 0.5 + 0.5) * 255);
      image.data[offset + 1] = Math.round(((dy / length) * 0.5 + 0.5) * 255);
      image.data[offset + 2] = Math.round(((1 / length) * 0.5 + 0.5) * 255);
      image.data[offset + 3] = 255;
    }
  }
  nContext.putImageData(image, 0, 0);
  normalEntry.texture.needsUpdate = true;
  colorMap.texture.repeat.set(4, 60);
  roughMap.texture.repeat.set(4, 60);
  normalEntry.texture.repeat.set(4, 60);
  return { map: colorMap.texture, roughnessMap: roughMap.texture, normalMap: normalEntry.texture };
}

export function createBikeScene(): BikeController {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(1, 1, false);
  const maxAnisotropy = Math.max(8, renderer.capabilities.getMaxAnisotropy());

  const canvas = renderer.domElement;
  canvas.dataset.testid = 'bike-canvas';
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.touchAction = 'none';

  const scene = new THREE.Scene();
  const backgroundTexture = makeRadialTexture('#171221', '#060608');
  scene.background = backgroundTexture;
  backgroundTexture.anisotropy = maxAnisotropy;
  const studioFog = new THREE.Fog(0x060608, 10, 34);
  scene.fog = studioFog;

  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 60);
  camera.position.set(3.2, 2.0, 4.6);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.82, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 1.2;
  controls.maxDistance = 9;
  controls.minPolarAngle = 0.12;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.autoRotateSpeed = 0.8;
  controls.update();

  let environmentTarget: THREE.WebGLRenderTarget | null = null;
  function ensureEnvironment(): void {
    if (environmentTarget) return;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    environmentTarget = pmrem.fromScene(room, 0.04);
    scene.environment = environmentTarget.texture;
    room.dispose();
    pmrem.dispose();
  }

  const hemi = new THREE.HemisphereLight(0xdfe6ff, 0x101014, 0.25);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(3.5, 5.5, 4.0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -3;
  key.shadow.camera.right = 3;
  key.shadow.camera.top = 3;
  key.shadow.camera.bottom = -1;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 15;
  key.shadow.bias = -0.0002;
  key.shadow.normalBias = 0.02;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x9fb4ff, 0.6);
  fill.position.set(-4, 2.5, -3);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xe0342b, 0.4);
  rim.position.set(-2, 3, -5);
  scene.add(rim);

  const floorTexture = makeRadialTexture('#1a1a22', '#060608');
  floorTexture.anisotropy = maxAnisotropy;
  const floorMaterial = new THREE.MeshBasicMaterial({ map: floorTexture });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const shadowCatcher = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.ShadowMaterial({ opacity: 0.35 }),
  );
  shadowCatcher.rotation.x = -Math.PI / 2;
  shadowCatcher.position.y = 0.001;
  shadowCatcher.receiveShadow = true;
  scene.add(shadowCatcher);

  const contactTexture = makeContactTexture();
  contactTexture.anisotropy = maxAnisotropy;
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 1.4),
    new THREE.MeshBasicMaterial({
      map: contactTexture,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.set(0, 0.004, 0);
  scene.add(contact);

  const paint = makePaintTexture();
  paint.texture.anisotropy = maxAnisotropy;
  const logoTexture = makeLogoTexture();
  logoTexture.anisotropy = maxAnisotropy;
  const paintSurface = makePaintSurfaceMaps();
  paintSurface.bump.anisotropy = maxAnisotropy;
  paintSurface.roughness.anisotropy = maxAnisotropy;
  const sparkleNormal = makeSparkleNormalTexture();
  sparkleNormal.anisotropy = maxAnisotropy;
  const paintMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: paint.texture,
    bumpMap: paintSurface.bump,
    bumpScale: 0.0015,
    roughnessMap: paintSurface.roughness,
    roughness: 0.16,
    metalness: 0.05,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.1,
  });
  const accentMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xe0342b,
    roughness: 0.25,
    metalness: 0.35,
    clearcoat: 0.8,
    clearcoatRoughness: 0.12,
  });
  const logoMaterial = new THREE.MeshBasicMaterial({
    map: logoTexture,
    color: 0xffffff,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const brushedRoughness = makeBrushedRoughnessTexture();
  brushedRoughness.anisotropy = maxAnisotropy;
  const groupBrushed = brushedRoughness.clone();
  groupBrushed.repeat.set(8, 8);
  groupBrushed.needsUpdate = true;
  const cassetteBrushed = brushedRoughness.clone();
  cassetteBrushed.repeat.set(6, 6);
  cassetteBrushed.needsUpdate = true;
  const spokeBrushed = brushedRoughness.clone();
  spokeBrushed.repeat.set(2, 2);
  spokeBrushed.needsUpdate = true;
  const carbonMaps = makeCarbonTextures();
  carbonMaps.map.repeat.set(4, 1);
  carbonMaps.roughnessMap.repeat.set(4, 1);
  carbonMaps.map.anisotropy = maxAnisotropy;
  carbonMaps.roughnessMap.anisotropy = maxAnisotropy;

  const carbonMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: carbonMaps.map,
    roughnessMap: carbonMaps.roughnessMap,
    roughness: 0.42,
    metalness: 0.25,
    clearcoat: 0.7,
    clearcoatRoughness: 0.2,
  });
  const tireMaterial = new THREE.MeshStandardMaterial({
    color: 0x141416,
    roughness: 0.92,
    metalness: 0.02,
  });
  const rimMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x232329,
    roughness: 0.3,
    metalness: 0.45,
    clearcoat: 0.8,
    clearcoatRoughness: 0.15,
  });
  const spokeMaterial = new THREE.MeshStandardMaterial({
    color: 0xb9bcc0,
    roughness: 0.35,
    metalness: 0.85,
    roughnessMap: spokeBrushed,
  });
  const rotorMaterial = new THREE.MeshStandardMaterial({
    color: 0xc9ccd0,
    roughness: 0.28,
    metalness: 0.9,
    side: THREE.DoubleSide,
  });
  const rubberMaterial = new THREE.MeshStandardMaterial({
    color: 0x202024,
    roughness: 0.8,
    metalness: 0.05,
  });
  const leatherMaterial = new THREE.MeshStandardMaterial({
    color: 0x1a1a1e,
    roughness: 0.62,
    metalness: 0.05,
  });
  const chainMaterial = new THREE.MeshStandardMaterial({
    color: 0x6f7378,
    roughness: 0.4,
    metalness: 0.85,
  });
  const cassetteMaterial = new THREE.MeshStandardMaterial({
    color: 0xb9bcc0,
    roughness: 0.3,
    metalness: 0.9,
    roughnessMap: cassetteBrushed,
  });
  const groupMetalMaterial = new THREE.MeshStandardMaterial({
    color: 0x2b2b30,
    roughness: 0.32,
    metalness: 0.72,
    roughnessMap: groupBrushed,
  });
  const bottleMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x2a2a30,
    roughness: 0.4,
    metalness: 0.1,
    clearcoat: 0.6,
    clearcoatRoughness: 0.2,
  });
  const tapeMaterial = new THREE.MeshStandardMaterial({
    color: 0x2e2e33,
    roughness: 0.7,
    metalness: 0.05,
  });
  // F-NEW-011 座舱配件材质（工程示意：码表机身 / 屏幕 / 码表架）
  const computerBodyMaterial = new THREE.MeshStandardMaterial({
    color: 0x15171a,
    roughness: 0.5,
    metalness: 0.2,
  });
  const computerScreenMaterial = new THREE.MeshStandardMaterial({
    color: 0x0b1218,
    roughness: 0.25,
    metalness: 0.05,
    emissive: 0x2c6c8a,
    emissiveIntensity: 0.55,
  });
  const mountMaterial = new THREE.MeshStandardMaterial({
    color: 0x1c1e21,
    roughness: 0.58,
    metalness: 0.28,
  });

  const bike = new THREE.Group();
  scene.add(bike);
  const frameGroup = new THREE.Group();
  const frontWheelGroup = new THREE.Group();
  const rearWheelGroup = new THREE.Group();
  const drivetrainGroup = new THREE.Group();
  const cockpitGroup = new THREE.Group();
  bike.add(frameGroup, frontWheelGroup, rearWheelGroup, drivetrainGroup, cockpitGroup);
  frontWheelGroup.position.copy(FRONT_AXLE);
  rearWheelGroup.position.copy(REAR_AXLE);

  const assemblies: Assembly[] = [
    { group: frameGroup, base: new THREE.Vector3(), exploded: new THREE.Vector3() },
    { group: frontWheelGroup, base: FRONT_AXLE.clone(), exploded: new THREE.Vector3(0.42, 0.12, 0.35) },
    { group: rearWheelGroup, base: REAR_AXLE.clone(), exploded: new THREE.Vector3(-0.42, 0.1, -0.25) },
    { group: drivetrainGroup, base: new THREE.Vector3(), exploded: new THREE.Vector3(0.05, -0.04, 0.62) },
    { group: cockpitGroup, base: new THREE.Vector3(), exploded: new THREE.Vector3(0.1, 0.38, 0.12) },
  ];

  let currentState: BuildState = {
    ...DEFAULT_STATE,
    paint: { ...DEFAULT_STATE.paint },
  };
  let lastPaintSignature = '';
  let lastPaintMaterial: PaintConfig['material'] | null = null;
  let lastPaintFinish: PaintConfig['finish'] | null = null;
  let mode: ViewMode = 'full';
  let disposed = false;
  let mountedContainer: HTMLElement | null = null;
  let resizeObserver: ResizeObserver | null = null;
  let rafId = 0;
  let lastTime = performance.now();
  let dirty = true;
  let autoRotateRequested = false;
  let cameraTween: CameraTween | null = null;
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = motionQuery.matches;

  let rideOn = false;
  let rideCamMode: RideCameraMode = 'follow';
  let rideSpeed = 0;
  let rideT = 0;
  let rideDist = 0;
  let rideEnergy = 100;
  let rideHr = 98;
  let rideSway = 0;
  let pedalAngle = 0;
  let wheelAngle = 0;
  let rideAero = 90;
  let roadGroup: THREE.Group | null = null;
  let rideWeather: 'sunny' | 'dusk' | 'rain' = 'sunny';
  let rideSwayInput = false;
  let rideCamTween: RideCamTween | null = null;
  // 超车镜头状态（AC-3.4）：null = 未触发；触发后 1.2s smoothstep 回常规跟拍位。
  let overtakeTween: { elapsed: number } | null = null;
  let overtakeCooldown = 0;
  /** 上帧「跟车中」判定（v>20 且未加速）：加速脱离跟车即超车触发条件的一半。 */
  let rideWasDrafting = false;
  let riderPrefs: RiderViewPrefs = { handedness: 'right', posture: 'auto', defaultCamera: 'follow' };
  let roadTextures: { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } | null = null;

  const RIDE_WEATHER_PRESETS: Record<
    'sunny' | 'dusk' | 'rain',
    {
      bg: number;
      fogNear: number;
      fogFar: number;
      hemi: number;
      keyColor: number;
      key: number;
      fill: number;
      rim: number;
      wind: number;
    }
  > = {
    sunny: { bg: 0xa8c4d6, fogNear: 10, fogFar: 42, hemi: 0.9, keyColor: 0xffffff, key: 2.2, fill: 0.5, rim: 0.2, wind: 2.1 },
    dusk: { bg: 0x37264a, fogNear: 9, fogFar: 36, hemi: 0.55, keyColor: 0xffb36b, key: 1.7, fill: 0.3, rim: 0.5, wind: 1.4 },
    rain: { bg: 0x5d6b74, fogNear: 7, fogFar: 26, hemi: 0.55, keyColor: 0xbcc8d6, key: 0.7, fill: 0.45, rim: 0.12, wind: 3.8 },
  };

  interface WeatherTweenState {
    fromBg: THREE.Color;
    fromFogColor: THREE.Color;
    fromFogNear: number;
    fromFogFar: number;
    fromHemi: number;
    fromKeyColor: THREE.Color;
    fromKey: number;
    fromFill: number;
    fromRim: number;
    toBg: THREE.Color;
    toKeyColor: THREE.Color;
    to: {
      bg: number;
      fogNear: number;
      fogFar: number;
      hemi: number;
      keyColor: number;
      key: number;
      fill: number;
      rim: number;
      wind: number;
    };
    elapsed: number;
  }
  const rideBackground = new THREE.Color();
  const rideFog = new THREE.Fog(0x060608, 10, 42);
  let weatherTween: WeatherTweenState | null = null;

  function applyRideWeather(): void {
    // Weather changes tween over 0.8s smoothstep (hard cut under reduced motion).
    const preset: {
      bg: number;
      fogNear: number;
      fogFar: number;
      hemi: number;
      keyColor: number;
      key: number;
      fill: number;
      rim: number;
      wind: number;
    } = RIDE_WEATHER_PRESETS[rideWeather];
    if (reducedMotion) {
      setWeatherInstant(preset);
      dirty = true;
      return;
    }
    const bg = scene.background;
    const fog = scene.fog;
    weatherTween = {
      fromBg: bg instanceof THREE.Color ? bg.clone() : rideBackground.clone(),
      fromFogColor: fog instanceof THREE.Fog ? fog.color.clone() : rideFog.color.clone(),
      fromFogNear: fog instanceof THREE.Fog ? fog.near : rideFog.near,
      fromFogFar: fog instanceof THREE.Fog ? fog.far : rideFog.far,
      fromHemi: hemi.intensity,
      fromKeyColor: key.color.clone(),
      fromKey: key.intensity,
      fromFill: fill.intensity,
      fromRim: rim.intensity,
      toBg: new THREE.Color(preset.bg),
      toKeyColor: new THREE.Color(preset.keyColor),
      to: preset,
      elapsed: 0,
    };
    scene.background = rideBackground;
    scene.fog = rideFog;
    dirty = true;
  }

  function setWeatherInstant(preset: {
    bg: number;
    fogNear: number;
    fogFar: number;
    hemi: number;
    keyColor: number;
    key: number;
    fill: number;
    rim: number;
    wind: number;
  }): void {
    weatherTween = null;
    rideBackground.setHex(preset.bg);
    scene.background = rideBackground;
    rideFog.color.setHex(preset.bg);
    rideFog.near = preset.fogNear;
    rideFog.far = preset.fogFar;
    scene.fog = rideFog;
    hemi.intensity = preset.hemi;
    key.color.setHex(preset.keyColor);
    key.intensity = preset.key;
    fill.intensity = preset.fill;
    rim.intensity = preset.rim;
  }

  function updateWeatherTween(delta: number): boolean {
    if (!weatherTween) return false;
    const tween = weatherTween;
    tween.elapsed += delta;
    const t = clamp(tween.elapsed / 0.8, 0, 1);
    const eased = t * t * (3 - 2 * t);
    rideBackground.lerpColors(tween.fromBg, tween.toBg, eased);
    rideFog.color.lerpColors(tween.fromFogColor, tween.toBg, eased);
    rideFog.near = tween.fromFogNear + (tween.to.fogNear - tween.fromFogNear) * eased;
    rideFog.far = tween.fromFogFar + (tween.to.fogFar - tween.fromFogFar) * eased;
    hemi.intensity = tween.fromHemi + (tween.to.hemi - tween.fromHemi) * eased;
    key.color.lerpColors(tween.fromKeyColor, tween.toKeyColor, eased);
    key.intensity = tween.fromKey + (tween.to.key - tween.fromKey) * eased;
    fill.intensity = tween.fromFill + (tween.to.fill - tween.fromFill) * eased;
    rim.intensity = tween.fromRim + (tween.to.rim - tween.fromRim) * eased;
    if (t >= 1) weatherTween = null;
    dirty = true;
    return true;
  }
  let chainringMeshes: THREE.Mesh[] = [];
  let lastTelemetry: RideTelemetry = emptyTelemetry();
  const studioCamPos = new THREE.Vector3();
  const studioCamTarget = new THREE.Vector3();
  const rideCamPos = new THREE.Vector3();
  const rideCamTarget = new THREE.Vector3();

  function buildFrame(id: string): void {
    disposeGroup(frameGroup);
    const spec = frameSpec(id);
    const seatTop = new THREE.Vector3(spec.seatX, 1.27, 0);
    const headBottom = new THREE.Vector3(spec.headX, 1.02, 0);
    const headTop = new THREE.Vector3(spec.headX - 0.07, 1.29, 0);
    const seatCluster = new THREE.Vector3(spec.seatX + 0.02, 1.22, 0);

    bakedTube(frameGroup, BB, headBottom, spec.down * 0.9, spec.down, paintMaterial, spec.aero);
    bakedTube(frameGroup, seatTop, headTop, spec.top, spec.top * 0.9, paintMaterial, spec.aero);
    bakedTube(frameGroup, BB, seatTop, spec.seat, spec.seat * 0.82, paintMaterial, spec.aero);
    bakedTube(frameGroup, headBottom, headTop, spec.head, spec.head * 0.86, paintMaterial, false);
    // Rounded lugs blend the tube junctions (no hard black seam at the welds).
    roundedJoint(frameGroup, headBottom, Math.max(spec.head, spec.down) * 0.98, paintMaterial);
    roundedJoint(frameGroup, headTop, Math.max(spec.head * 0.86, spec.top) * 0.98, paintMaterial);
    roundedJoint(frameGroup, seatTop, Math.max(spec.seat * 0.82, spec.top) * 0.98, paintMaterial);
    roundedJoint(frameGroup, seatCluster, spec.seat * 0.84, paintMaterial);

    for (const side of [-1, 1]) {
      const rearDrop = new THREE.Vector3(REAR_AXLE.x, REAR_AXLE.y, side * 0.055);
      const seatStayTop = new THREE.Vector3(seatCluster.x, seatCluster.y, side * 0.035);
      const chainStayBB = new THREE.Vector3(BB.x, BB.y, side * 0.05);
      bakedTube(frameGroup, rearDrop, seatStayTop, 0.018, 0.014, paintMaterial, false);
      bakedTube(frameGroup, rearDrop, chainStayBB, 0.022, 0.026, paintMaterial, spec.aero);
      const forkTop = new THREE.Vector3(headBottom.x, headBottom.y - 0.02, side * 0.045);
      const forkMid = new THREE.Vector3(headBottom.x + 0.16, 0.86, side * 0.052);
      const forkDrop = new THREE.Vector3(FRONT_AXLE.x, FRONT_AXLE.y, side * 0.06);
      bakedCurve(frameGroup, [forkTop, forkMid, forkDrop], spec.fork, paintMaterial);
      box(frameGroup, [0.05, 0.07, 0.018], [REAR_AXLE.x, REAR_AXLE.y, side * 0.06], accentMaterial);
      box(frameGroup, [0.045, 0.06, 0.016], [FRONT_AXLE.x, FRONT_AXLE.y, side * 0.065], accentMaterial);
    }

    zCylinder(frameGroup, 0.052, 0.11, BB.x, BB.y, 0, paintMaterial, 28);
    zCylinder(frameGroup, spec.head * 1.05, 0.018, headTop.x, headTop.y + 0.01, 0, accentMaterial, 28);
    zCylinder(frameGroup, spec.seat * 1.05, 0.016, seatTop.x, seatTop.y + 0.01, 0, accentMaterial, 28);

    // Brake calipers straddling each rotor.
    box(frameGroup, [0.05, 0.09, 0.05], [FRONT_AXLE.x - 0.03, FRONT_AXLE.y + 0.15, -0.075], carbonMaterial, 0.2);
    box(frameGroup, [0.06, 0.08, 0.05], [REAR_AXLE.x + 0.07, REAR_AXLE.y + 0.13, -0.075], carbonMaterial, -0.3);

    // Bottle cage + bottle on the down tube.
    const downDir = new THREE.Vector3().subVectors(headBottom, BB).normalize();
    const downPerp = new THREE.Vector3(-downDir.y, downDir.x, 0);
    const bottleCenter = new THREE.Vector3().addVectors(BB, headBottom).multiplyScalar(0.5)
      .addScaledVector(downPerp, spec.down + 0.045);
    const bottleA = bottleCenter.clone().addScaledVector(downDir, -0.11);
    const bottleB = bottleCenter.clone().addScaledVector(downDir, 0.11);
    tubeBetween(frameGroup, bottleA, bottleB, 0.035, bottleMaterial, 20);
    const cap = tubeBetween(
      frameGroup,
      bottleB,
      bottleB.clone().addScaledVector(downDir, 0.03),
      0.016,
      accentMaterial,
      12,
    );
    cap.castShadow = true;
    const cageAxis = new THREE.Vector3(0, 0, 1);
    for (const offset of [-0.06, 0.06]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.004, 16, 32), accentMaterial);
      ring.position.copy(bottleCenter).addScaledVector(downDir, offset);
      ring.quaternion.setFromUnitVectors(cageAxis, downDir);
      ring.castShadow = true;
      frameGroup.add(ring);
    }
    box(
      frameGroup,
      [0.02, 0.05, 0.02],
      [bottleCenter.x - downPerp.x * 0.04, bottleCenter.y - downPerp.y * 0.04, 0],
      accentMaterial,
    );

    const downMid = new THREE.Vector3().addVectors(BB, headBottom).multiplyScalar(0.5);
    const downAngle = Math.atan2(headBottom.y - BB.y, headBottom.x - BB.x);
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.1), logoMaterial);
    logo.position.set(downMid.x, downMid.y, spec.down * 1.35 + 0.004);
    logo.rotation.z = downAngle;
    frameGroup.add(logo);
    const logoBack = logo.clone();
    logoBack.position.z = -(spec.down * 1.35 + 0.004);
    logoBack.rotation.y = Math.PI;
    frameGroup.add(logoBack);
  }

  function buildWheel(group: THREE.Group, id: string): void {
    disposeGroup(group);
    const spec = wheelSpec(id);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.668, 0.026, 32, 96), tireMaterial);
    tire.castShadow = true;
    tire.receiveShadow = true;
    group.add(tire);

    const rim = new THREE.Mesh(rimGeometry(spec), rimMaterial);
    rim.castShadow = true;
    rim.receiveShadow = true;
    group.add(rim);

    zCylinder(group, 0.034, 0.11, 0, 0, 0, carbonMaterial, 24);
    zCylinder(group, 0.064, 0.012, 0, 0, 0.048, carbonMaterial, 24);
    zCylinder(group, 0.064, 0.012, 0, 0, -0.048, carbonMaterial, 24);
    zCylinder(group, 0.012, 0.15, 0, 0, 0, spokeMaterial, 16);

    const inner = 0.646 - spec.depth / 1000 + 0.004;
    const spokeCount = spec.bladed ? 24 : 28;
    for (let i = 0; i < spokeCount; i += 1) {
      const theta = (i / spokeCount) * Math.PI * 2;
      const side = i % 2 === 0 ? 1 : -1;
      const hubAngle = theta + side * 0.16;
      const start = new THREE.Vector3(Math.cos(hubAngle) * 0.055, Math.sin(hubAngle) * 0.055, side * 0.045);
      const end = new THREE.Vector3(Math.cos(theta) * inner, Math.sin(theta) * inner, side * 0.008);
      tubeBetween(group, start, end, spec.bladed ? 0.0024 : 0.002, spokeMaterial, 8);
    }

    const rotor = new THREE.Mesh(rotorGeometry(), rotorMaterial);
    rotor.position.z = -0.075;
    rotor.castShadow = true;
    group.add(rotor);
    for (let i = 0; i < 6; i += 1) {
      const angle = (i / 6) * Math.PI * 2;
      const start = new THREE.Vector3(Math.cos(angle) * 0.035, Math.sin(angle) * 0.035, -0.075);
      const end = new THREE.Vector3(Math.cos(angle) * 0.105, Math.sin(angle) * 0.105, -0.075);
      tubeBetween(group, start, end, 0.006, rotorMaterial, 8);
    }
    zCylinder(group, 0.02, 0.02, 0, -0.62, 0, rubberMaterial, 10);
  }

  function buildDrivetrain(id: string): void {
    disposeGroup(drivetrainGroup);
    chainringMeshes = [];
    const spec = groupSpec(id);
    groupMetalMaterial.color.set(spec.color);
    groupMetalMaterial.roughness = spec.roughness;
    groupMetalMaterial.metalness = spec.metalness;

    const chainZ = 0.075;
    const ringRadius = 0.145 + (spec.teeth - 48) * 0.006;
    const cassOuter = 0.11;

    // Solid chainring discs with a toothed outer edge (no spokes).
    const outerRing = new THREE.Mesh(
      gearGeometry(spec.teeth, ringRadius, 0.03, 0.006),
      groupMetalMaterial,
    );
    outerRing.position.set(BB.x, BB.y, chainZ);
    outerRing.castShadow = true;
    drivetrainGroup.add(outerRing);
    chainringMeshes.push(outerRing);
    if (!spec.onePiece) {
      const innerRing = new THREE.Mesh(
        gearGeometry(Math.max(30, spec.teeth - 16), ringRadius * 0.72, 0.03, 0.005),
        groupMetalMaterial,
      );
      innerRing.position.set(BB.x, BB.y, chainZ - 0.02);
      innerRing.castShadow = true;
      drivetrainGroup.add(innerRing);
      chainringMeshes.push(innerRing);
    }
    zCylinder(drivetrainGroup, 0.035, 0.05, BB.x, BB.y, chainZ - 0.01, groupMetalMaterial, 24);

    // Two crank arms + two pedals (with instanced anti-slip pins).
    const pedalPinGeometry = new THREE.CylinderGeometry(0.0016, 0.0016, 0.005, 6);
    for (const side of [1, -1]) {
      const angle = side === 1 ? -0.6 : Math.PI - 0.6;
      const armStart = new THREE.Vector3(BB.x, BB.y, side === 1 ? chainZ + 0.02 : -0.06);
      const end = new THREE.Vector3(
        BB.x + Math.cos(angle) * 0.17,
        BB.y + Math.sin(angle) * 0.17,
        side * 0.12,
      );
      const arm = tubeBetween(drivetrainGroup, armStart, end, 0.019, groupMetalMaterial, 12);
      arm.scale.z = 0.65;
      zCylinder(drivetrainGroup, 0.012, 0.06, end.x, end.y, side * 0.15, spokeMaterial, 12);
      box(drivetrainGroup, [0.09, 0.02, 0.05], [end.x, end.y, side * 0.18], rubberMaterial);
      box(drivetrainGroup, [0.09, 0.006, 0.05], [end.x, end.y + 0.012, side * 0.18], spokeMaterial);
      const pins = new THREE.InstancedMesh(pedalPinGeometry, spokeMaterial, 10);
      let pinIndex = 0;
      const pinMatrix = new THREE.Matrix4();
      for (let gx = -2; gx <= 2; gx += 1) {
        for (const gz of [-0.015, 0.015]) {
          pinMatrix.makeTranslation(end.x + gx * 0.02, end.y + 0.0175, side * 0.18 + gz);
          pins.setMatrixAt(pinIndex, pinMatrix);
          pinIndex += 1;
        }
      }
      pins.instanceMatrix.needsUpdate = true;
      pins.castShadow = true;
      drivetrainGroup.add(pins);
    }

    // Cassette: stacked solid discs at the rear hub, largest aligned with the chain line.
    const bigSprocket = new THREE.Mesh(gearGeometry(36, cassOuter, 0.02, 0.003), cassetteMaterial);
    bigSprocket.position.set(REAR_AXLE.x, REAR_AXLE.y, chainZ);
    bigSprocket.castShadow = true;
    drivetrainGroup.add(bigSprocket);
    for (let i = 1; i < spec.sprockets; i += 1) {
      const radius = cassOuter - i * 0.0045;
      zCylinder(drivetrainGroup, radius, 0.003, REAR_AXLE.x, REAR_AXLE.y, chainZ + i * 0.005, cassetteMaterial, 32);
    }
    zCylinder(drivetrainGroup, 0.03, 0.012, REAR_AXLE.x, REAR_AXLE.y, chainZ + spec.sprockets * 0.005, groupMetalMaterial, 20);

    // Rear derailleur + pulleys.
    const upperPulley = new THREE.Vector3(-0.95, 0.48, chainZ);
    const lowerPulley = new THREE.Vector3(-0.88, 0.36, chainZ);
    box(drivetrainGroup, [0.07, 0.1, 0.04], [-1.0, 0.58, chainZ], groupMetalMaterial, -0.2);
    tubeBetween(drivetrainGroup, new THREE.Vector3(-0.98, 0.55, chainZ), upperPulley, 0.012, groupMetalMaterial, 8);
    tubeBetween(drivetrainGroup, upperPulley, lowerPulley, 0.01, groupMetalMaterial, 8);
    for (const pulley of [upperPulley, lowerPulley]) {
      const gear = new THREE.Mesh(gearGeometry(12, 0.035, 0.012, 0.006), cassetteMaterial);
      gear.position.copy(pulley);
      drivetrainGroup.add(gear);
    }
    box(drivetrainGroup, [0.05, 0.08, 0.03], [-0.42, 0.55, chainZ - 0.02], groupMetalMaterial, 0.15);

    // Closed chain: top run + cassette wrap + bottom run via pulleys + chainring wrap.
    const chainPoints: THREE.Vector3[] = [];
    const push = (x: number, y: number): void => {
      chainPoints.push(new THREE.Vector3(x, y, chainZ));
    };
    push(BB.x, BB.y + ringRadius);
    push(REAR_AXLE.x, REAR_AXLE.y + cassOuter);
    for (let a = 110; a <= 270; a += 20) {
      const rad = (a * Math.PI) / 180;
      push(REAR_AXLE.x + Math.cos(rad) * cassOuter, REAR_AXLE.y + Math.sin(rad) * cassOuter);
    }
    push(upperPulley.x, upperPulley.y);
    push(lowerPulley.x, lowerPulley.y);
    push(BB.x, BB.y - ringRadius);
    for (let a = 290; a <= 430; a += 20) {
      const rad = (a * Math.PI) / 180;
      push(BB.x + Math.cos(rad) * ringRadius, BB.y + Math.sin(rad) * ringRadius);
    }
    const chainCurve = new THREE.CatmullRomCurve3(chainPoints, true, 'catmullrom', 0.05);
    const chain = new THREE.Mesh(new THREE.TubeGeometry(chainCurve, 220, 0.007, 8, true), chainMaterial);
    chain.castShadow = true;
    drivetrainGroup.add(chain);
    const linkGeometry = new RoundedBoxGeometry(0.018, 0.008, 0.011, 1, 0.002);
    const links = new THREE.InstancedMesh(linkGeometry, cassetteMaterial, 120);
    const matrix = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const xAxis = new THREE.Vector3(1, 0, 0);
    for (let i = 0; i < 120; i += 1) {
      const t = i / 120;
      const point = chainCurve.getPointAt(t);
      const tangent = chainCurve.getTangentAt(t).normalize();
      quat.setFromUnitVectors(xAxis, tangent);
      matrix.compose(point, quat, new THREE.Vector3(1, 1, 1));
      links.setMatrixAt(i, matrix);
    }
    links.instanceMatrix.needsUpdate = true;
    links.castShadow = true;
    drivetrainGroup.add(links);
  }

  /**
   * F-NEW-011 车把几何规格：相对 stemEnd 的局部偏移（x 向前、y 向上、z 横向 × side）。
   * 未装（handlebarId 缺省）= STOCK_BAR，与原厂弯把逐参数一致，保证默认外观与相机标定不变。
   */
  interface BarGeometrySpec {
    /** 上把半宽（m）。 */
    halfWidth: number;
    /** 弯把曲线采样点 [dx, dy, dzOff]。 */
    curve: Array<[number, number, number]>;
    /** 弯把管径。 */
    tubeRadius: number;
    hoodSize: [number, number, number];
    hoodOffset: [number, number];
    hoodTilt: number;
    leverFrom: [number, number];
    leverTo: [number, number];
    /** 上把缠绕段数（-0.16..0.16 均布）；气动扁上把为 0，改走上把外侧缠绕。 */
    topsWraps: number;
    /** 气动扁上把截面 [前后向厚度, 高度, 横向长度]；缺省为圆管。 */
    aeroTops?: [number, number, number];
    /** 气动弯把外侧转角缠绕段数（每侧）。 */
    aeroEdgeWraps?: number;
    dropWraps: number;
  }

  const STOCK_BAR: BarGeometrySpec = {
    halfWidth: 0.2,
    curve: [
      [0, 0, 0],
      [0.12, -0.01, 0.01],
      [0.18, -0.1, 0.01],
      [0.14, -0.22, 0.01],
      [0.02, -0.24, 0.01],
    ],
    tubeRadius: 0.017,
    hoodSize: [0.06, 0.09, 0.035],
    hoodOffset: [0.1, -0.04],
    hoodTilt: -0.25,
    leverFrom: [0.12, -0.06],
    leverTo: [0.15, -0.16],
    topsWraps: 9,
    dropWraps: 10,
  };

  const COMPACT_BAR: BarGeometrySpec = {
    halfWidth: 0.185,
    curve: [
      [0, 0, 0],
      [0.085, -0.006, 0.008],
      [0.128, -0.072, 0.008],
      [0.112, -0.15, 0.008],
      [0.02, -0.17, 0.008],
    ],
    tubeRadius: 0.0165,
    hoodSize: [0.055, 0.082, 0.034],
    hoodOffset: [0.072, -0.036],
    hoodTilt: -0.2,
    leverFrom: [0.088, -0.052],
    leverTo: [0.106, -0.132],
    topsWraps: 8,
    dropWraps: 9,
  };

  const AERO_BAR: BarGeometrySpec = {
    halfWidth: 0.205,
    curve: [
      [0, 0, 0],
      [0.15, -0.014, 0.006],
      [0.205, -0.108, 0.006],
      [0.165, -0.23, 0.006],
      [0.026, -0.245, 0.006],
    ],
    tubeRadius: 0.0165,
    hoodSize: [0.064, 0.095, 0.036],
    hoodOffset: [0.122, -0.045],
    hoodTilt: -0.28,
    leverFrom: [0.146, -0.068],
    leverTo: [0.178, -0.168],
    topsWraps: 0,
    aeroTops: [0.05, 0.026, 0.37],
    aeroEdgeWraps: 3,
    dropWraps: 10,
  };

  function buildCockpit(
    frameId: string,
    accessory: Pick<BuildState, 'handlebarId' | 'computerId' | 'mountId'> = {},
  ): void {
    disposeGroup(cockpitGroup);
    const spec = frameSpec(frameId);
    const seatTop = new THREE.Vector3(spec.seatX, 1.27, 0);
    const saddleCenter = new THREE.Vector3(spec.seatX - 0.04, 1.49, 0);
    tubeBetween(cockpitGroup, seatTop, saddleCenter.clone().setY(1.46), 0.016, carbonMaterial, 16);

    const saddleShape = new THREE.Shape();
    saddleShape.moveTo(0.16, 0);
    saddleShape.quadraticCurveTo(0.06, 0.035, -0.08, 0.065);
    saddleShape.quadraticCurveTo(-0.16, 0.07, -0.15, 0);
    saddleShape.quadraticCurveTo(-0.16, -0.07, -0.08, -0.065);
    saddleShape.quadraticCurveTo(0.06, -0.035, 0.16, 0);
    const saddleGeometry = new THREE.ExtrudeGeometry(saddleShape, {
      depth: 0.035,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 3,
      curveSegments: 24,
    });
    saddleGeometry.rotateX(-Math.PI / 2);
    const saddle = new THREE.Mesh(saddleGeometry, leatherMaterial);
    saddle.position.copy(saddleCenter);
    saddle.castShadow = true;
    cockpitGroup.add(saddle);
    for (const side of [-1, 1]) {
      tubeBetween(
        cockpitGroup,
        new THREE.Vector3(saddleCenter.x - 0.1, saddleCenter.y - 0.03, side * 0.03),
        new THREE.Vector3(saddleCenter.x + 0.08, saddleCenter.y - 0.03, side * 0.02),
        0.005,
        spokeMaterial,
        8,
      );
    }
    box(cockpitGroup, [0.05, 0.03, 0.07], [saddleCenter.x - 0.01, saddleCenter.y - 0.035, 0], carbonMaterial);

    const headTop = new THREE.Vector3(spec.headX - 0.07, 1.29, 0);
    const stemEnd = new THREE.Vector3(headTop.x + 0.15, 1.34, 0);
    tubeBetween(cockpitGroup, headTop, stemEnd, 0.022, carbonMaterial, 16);
    box(cockpitGroup, [0.05, 0.05, 0.06], [stemEnd.x, stemEnd.y, 0], carbonMaterial);

    // ── 车把：未装 → 原厂弯把（STOCK_BAR），compact / aero 按目录款式切换 ──
    const barShape = findHandlebar(accessory.handlebarId)?.shape;
    const barSpec = barShape === 'compact' ? COMPACT_BAR : barShape === 'aero' ? AERO_BAR : STOCK_BAR;
    const tapeAxis = new THREE.Vector3(0, 0, 1);
    if (barSpec.aeroTops) {
      const [depth, height, length] = barSpec.aeroTops;
      box(cockpitGroup, [depth, height, length], [stemEnd.x, stemEnd.y, 0], carbonMaterial);
      // 扁上把两端 → 弯把转角的圆管过渡
      for (const side of [-1, 1]) {
        tubeBetween(
          cockpitGroup,
          new THREE.Vector3(stemEnd.x, stemEnd.y, side * (length / 2 - 0.004)),
          new THREE.Vector3(stemEnd.x, stemEnd.y, side * barSpec.halfWidth),
          barSpec.tubeRadius,
          carbonMaterial,
          12,
        );
      }
      const edgeWraps = barSpec.aeroEdgeWraps ?? 3;
      for (const side of [-1, 1]) {
        for (let i = 0; i < edgeWraps; i += 1) {
          const z = side * (barSpec.halfWidth - 0.012 - i * 0.03);
          const wrap = new THREE.Mesh(
            new THREE.TorusGeometry(barSpec.tubeRadius + 0.0015, 0.0035, 16, 32),
            tapeMaterial,
          );
          wrap.position.set(stemEnd.x, stemEnd.y, z);
          cockpitGroup.add(wrap);
        }
      }
    } else {
      tubeBetween(
        cockpitGroup,
        new THREE.Vector3(stemEnd.x, stemEnd.y, -barSpec.halfWidth),
        new THREE.Vector3(stemEnd.x, stemEnd.y, barSpec.halfWidth),
        barSpec.tubeRadius,
        rubberMaterial,
        16,
      );
      // Bar-tape wrap on the tops.
      for (let i = 0; i < barSpec.topsWraps; i += 1) {
        const z = -0.16 + i * 0.04;
        const wrap = new THREE.Mesh(
          new THREE.TorusGeometry(barSpec.tubeRadius + 0.0015, 0.0035, 16, 32),
          tapeMaterial,
        );
        wrap.position.set(stemEnd.x, stemEnd.y, z);
        cockpitGroup.add(wrap);
      }
    }
    // ── 下把弯管 / 把带 / 手变 / 刹把（按 barSpec 参数）──
    for (const side of [-1, 1]) {
      const z = side * barSpec.halfWidth;
      const dropPoints = barSpec.curve.map(
        ([dx, dy, dz]) => new THREE.Vector3(stemEnd.x + dx, stemEnd.y + dy, z + side * dz),
      );
      const curve = new THREE.CatmullRomCurve3(dropPoints);
      const bar = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 32, barSpec.tubeRadius, 12, false),
        rubberMaterial,
      );
      bar.castShadow = true;
      cockpitGroup.add(bar);
      // Bar-tape wrap segments following the drop curve.
      for (let i = 1; i <= barSpec.dropWraps; i += 1) {
        const t = i / (barSpec.dropWraps + 1);
        const wrap = new THREE.Mesh(
          new THREE.TorusGeometry(barSpec.tubeRadius + 0.0015, 0.0035, 16, 32),
          tapeMaterial,
        );
        wrap.position.copy(curve.getPointAt(t));
        wrap.quaternion.setFromUnitVectors(tapeAxis, curve.getTangentAt(t).normalize());
        cockpitGroup.add(wrap);
      }
      box(
        cockpitGroup,
        barSpec.hoodSize,
        [stemEnd.x + barSpec.hoodOffset[0], stemEnd.y + barSpec.hoodOffset[1], z],
        rubberMaterial,
        barSpec.hoodTilt,
      );
      tubeBetween(
        cockpitGroup,
        new THREE.Vector3(stemEnd.x + barSpec.leverFrom[0], stemEnd.y + barSpec.leverFrom[1], z),
        new THREE.Vector3(stemEnd.x + barSpec.leverTo[0], stemEnd.y + barSpec.leverTo[1], z),
        0.008,
        carbonMaterial,
        8,
      );
    }

    // ── 码表架 + 码表（可选，工程示意几何；未装则完全不生成）──
    const mountModel = findMount(accessory.mountId);
    const computerModel = findComputer(accessory.computerId);
    if (mountModel || computerModel) {
      let mountTop: THREE.Vector3;
      if (mountModel && mountModel.style === 'out-front') {
        // 前置延伸：把立前端支臂 + 顶部卡座，码表悬在把横前方
        tubeBetween(
          cockpitGroup,
          new THREE.Vector3(stemEnd.x + 0.01, stemEnd.y - 0.006, 0),
          new THREE.Vector3(stemEnd.x + 0.158, stemEnd.y + 0.012, 0),
          0.008,
          carbonMaterial,
          12,
        );
        box(
          cockpitGroup,
          [0.024, 0.014, 0.05],
          [stemEnd.x + 0.016, stemEnd.y - 0.002, 0],
          mountMaterial,
          -0.1,
        );
        const puckX = stemEnd.x + 0.167;
        const puckY = stemEnd.y + 0.016;
        const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.012, 24), mountMaterial);
        puck.position.set(puckX, puckY + 0.006, 0);
        puck.castShadow = true;
        cockpitGroup.add(puck);
        mountTop = new THREE.Vector3(puckX, puckY + 0.012, 0);
      } else {
        // 把立直装：把立顶盖上的短底座 + 卡座（未装架但装了码表时也落在把立顶位）
        if (mountModel) {
          box(cockpitGroup, [0.046, 0.012, 0.052], [stemEnd.x, stemEnd.y + 0.031, 0], mountMaterial);
        }
        const puckY = stemEnd.y + (mountModel ? 0.037 : 0.03);
        const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.01, 24), mountMaterial);
        puck.position.set(stemEnd.x, puckY + 0.005, 0);
        puck.castShadow = true;
        cockpitGroup.add(puck);
        mountTop = new THREE.Vector3(stemEnd.x, puckY + 0.01, 0);
      }
      if (computerModel) {
        // 机身尺寸随屏幕类型示意：彩色导航屏更大
        const bodySize: [number, number, number] =
          computerModel.screen === 'gps-color' ? [0.098, 0.02, 0.062] : [0.082, 0.018, 0.054];
        const bodyY = mountTop.y + bodySize[1] / 2;
        box(cockpitGroup, bodySize, [mountTop.x, bodyY, 0], computerBodyMaterial);
        // 屏幕面板：略小于机身、朝骑手微仰
        const screenSize: [number, number, number] = [bodySize[0] * 0.74, 0.003, bodySize[2] * 0.8];
        box(
          cockpitGroup,
          screenSize,
          [mountTop.x - bodySize[0] * 0.02, bodyY + bodySize[1] / 2 + 0.001, 0],
          computerScreenMaterial,
          -0.1,
        );
      }
    }
  }

  /* ===== P0 程序化参数化骑手（路线 A，零外部依赖，Canvas 贴图不使用） ===== */

  let riderGroup: THREE.Group | null = null;
  let riderHeadAnchor: THREE.Object3D | null = null;
  let riderHeadParts: THREE.Object3D[] = [];
  let riderConfig: AvatarConfig = makeAvatarConfig('logan-club');
  interface RiderMaterials {
    skin: THREE.MeshStandardMaterial;
    skinDark: THREE.MeshStandardMaterial;
    hair: THREE.MeshStandardMaterial;
    jersey: THREE.MeshStandardMaterial;
    jerseyAccent: THREE.MeshStandardMaterial;
    helmet: THREE.MeshStandardMaterial;
  }
  let riderMaterials: RiderMaterials | null = null;

  function taperTube(
    parent: THREE.Group,
    a: THREE.Vector3,
    b: THREE.Vector3,
    radiusA: number,
    radiusB: number,
    material: THREE.Material,
    segments = 14,
  ): THREE.Mesh {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = Math.max(dir.length(), 0.001);
    const geometry = new THREE.CylinderGeometry(radiusB, radiusA, len, segments);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  /** 两段肢体解析 IK：hip→knee→ankle（膝盖朝 +x 前方）。 */
  function solveTwoBone(
    hip: THREE.Vector3,
    ankle: THREE.Vector3,
    l1: number,
    l2: number,
    bendDir: THREE.Vector3,
  ): THREE.Vector3 {
    const delta = new THREE.Vector3().subVectors(ankle, hip);
    const flat = new THREE.Vector3(delta.x, delta.y, 0);
    let d = flat.length();
    const maxReach = (l1 + l2) * 0.995;
    if (d > maxReach) {
      flat.multiplyScalar(maxReach / (d || 1));
      d = maxReach;
    }
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0.0001, l1 * l1 - a * a));
    const dir = flat.clone().normalize();
    const flatBend = new THREE.Vector3(bendDir.x, bendDir.y, 0);
    const perp = flatBend.clone().addScaledVector(dir, -flatBend.dot(dir));
    if (perp.lengthSq() < 1e-6) perp.set(0, 1, 0);
    perp.normalize();
    const knee = new THREE.Vector3(
      hip.x + dir.x * a + perp.x * h,
      hip.y + dir.y * a + perp.y * h,
      (hip.z + ankle.z) * 0.5,
    );
    return knee;
  }

  function buildRider(): void {
    if (riderGroup) {
      bike.remove(riderGroup);
      disposeGroup(riderGroup);
      if (riderMaterials) {
        riderMaterials.skin.dispose();
        riderMaterials.skinDark.dispose();
        riderMaterials.hair.dispose();
        riderMaterials.jersey.dispose();
        riderMaterials.jerseyAccent.dispose();
        riderMaterials.helmet.dispose();
      }
      riderGroup = null;
      riderHeadAnchor = null;
      riderMaterials = null;
    }

    const config = riderConfig;
    const group = new THREE.Group();
    const materials: RiderMaterials = {
      skin: new THREE.MeshStandardMaterial({ color: config.head.skinTone, roughness: 0.68 }),
      skinDark: new THREE.MeshStandardMaterial({ color: new THREE.Color(config.head.skinTone).multiplyScalar(0.82), roughness: 0.7 }),
      hair: new THREE.MeshStandardMaterial({ color: config.head.hairColor, roughness: 0.85 }),
      jersey: new THREE.MeshStandardMaterial({ color: '#e9e7e2', roughness: 0.8 }),
      jerseyAccent: new THREE.MeshStandardMaterial({ color: '#c8102e', roughness: 0.8 }),
      helmet: new THREE.MeshStandardMaterial({ color: '#d0d3d6', roughness: 0.4, metalness: 0.15 }),
    };
    riderMaterials = materials;

    const s = config.body.heightCm / 175;
    // 竖直分量用 s²（AC-R.5）：150→195cm 头部锚点上移 ≥0.15m；175cm 基准不变。
    // 与导出纯函数 riderHeadAnchorLocal 保持同源（单一真值源）。
    const sv = s * s;
    const legRatio = config.body.legRatio;
    const armRatio = config.body.armRatio;
    const slim = config.body.bodyShape.slim;
    const athletic = config.body.bodyShape.athletic;
    const sturdy = config.body.bodyShape.sturdy;
    const chestR = THREE.MathUtils.clamp(0.135 + (athletic * 0.6 + sturdy * 0.4) * 0.0009, 0.12, 0.21);
    const waistR = THREE.MathUtils.clamp(0.125 + sturdy * 0.0007 - slim * 0.0004, 0.1, 0.18);
    const headR = 0.115 * s;

    // 固定接触锚点（与车架几何一致）：臀在座垫、手在弯把上沿、脚在踏板。
    const frame = frameSpec(currentState.frameId);
    const hip = new THREE.Vector3(frame.seatX - 0.02, 1.5, 0);
    const shoulder = hip.clone().add(new THREE.Vector3(0.45 * s, 0.13 * sv, 0));
    const pedalAngleA = -0.6;
    const foot1 = new THREE.Vector3(
      BB.x + Math.cos(pedalAngleA) * 0.17,
      BB.y + Math.sin(pedalAngleA) * 0.17,
      0.18,
    );
    const foot2 = new THREE.Vector3(
      BB.x + Math.cos(Math.PI - pedalAngleA) * 0.17,
      BB.y + Math.sin(Math.PI - pedalAngleA) * 0.17,
      -0.18,
    );
    const handTarget = new THREE.Vector3(frame.headX + 0.08, 1.35, 0);

    // 躯干（骑行服主色）+ 髋部（骑行裤）。
    taperTube(group, hip, shoulder, waistR, chestR, materials.jersey, 16);
    taperTube(group, hip.clone().add(new THREE.Vector3(0, 0.02, 0)), hip.clone().add(new THREE.Vector3(0.1, -0.06, 0)), waistR * 1.06, waistR, materials.jersey, 14);

    // 腿：髋→膝（裤）→踝（肤）→锁鞋，双脚贴合两侧踏板。
    const thigh = 0.66 * s * legRatio;
    const shin = 0.6 * s * legRatio;
    for (const side of [1, -1] as const) {
      const hipJoint = new THREE.Vector3(hip.x + 0.02, hip.y - 0.04, side * (waistR * 0.55));
      const ankleTarget = side === 1 ? foot1 : foot2;
      const knee = solveTwoBone(hipJoint, ankleTarget, thigh, shin, new THREE.Vector3(1, 0, 0));
      const ankle = hipJoint.clone().add(
        new THREE.Vector3().subVectors(ankleTarget, hipJoint).setLength(Math.min(ankleTarget.distanceTo(hipJoint), (thigh + shin) * 0.995)),
      );
      taperTube(group, hipJoint, knee, waistR * 0.5, chestR * 0.42, materials.jersey, 12);
      taperTube(group, knee, ankle, chestR * 0.4, 0.035, materials.skin, 12);
      const shoeColor = config.gear.shoes === 'road' ? '#e8e8ea' : config.gear.shoes === 'mtb' ? '#2a2a2e' : '#8a8f96';
      const shoe = new THREE.Mesh(new RoundedBoxGeometry(0.17 * s, 0.06, 0.075, 2, 0.02), new THREE.MeshStandardMaterial({ color: shoeColor, roughness: 0.5 }));
      shoe.position.set(ankle.x + 0.035 * s, ankle.y + 0.012, ankle.z);
      shoe.castShadow = true;
      group.add(shoe);
    }

    // 臂：肩→肘（袖）→腕（肤）→手（手套）。
    const upper = 0.35 * s * armRatio;
    const fore = 0.33 * s * armRatio;
    for (const side of [1, -1] as const) {
      const shoulderJoint = new THREE.Vector3(shoulder.x, shoulder.y + 0.01, side * chestR * 0.72);
      const wristTarget = handTarget.clone().setZ(side * 0.19);
      const wristDist = wristTarget.distanceTo(shoulderJoint);
      const reach = (upper + fore) * 0.995;
      const wrist = wristDist > reach
        ? shoulderJoint.clone().add(new THREE.Vector3().subVectors(wristTarget, shoulderJoint).setLength(reach))
        : wristTarget;
      const elbow = solveTwoBone(shoulderJoint, wrist, upper, fore, new THREE.Vector3(0, -1, 0));
      taperTube(group, shoulderJoint, elbow, chestR * 0.55, 0.042, materials.jersey, 12);
      taperTube(group, elbow, wrist, 0.042, 0.03, materials.skin, 12);
      if (config.gear.gloves === 'full') {
        taperTube(group, wrist.clone().add(new THREE.Vector3(-0.06, 0.02, 0)), wrist, 0.034, 0.036, materials.jerseyAccent, 10);
      }
      const handMat = config.gear.gloves === 'none' ? materials.skin : materials.jerseyAccent;
      const hand = new THREE.Mesh(new RoundedBoxGeometry(0.09, 0.045, 0.06, 2, 0.015), handMat);
      hand.position.set(wrist.x + 0.035, wrist.y - 0.005, wrist.z);
      hand.castShadow = true;
      group.add(hand);
    }

    // 头部：颈 + 头球（脸型控制缩放）+ 五官 + 发型 + 头盔。
    // 头部网格单独登记（需求7：第一人称下对主相机隐藏，颈/肩/四肢保留可见）。
    const headParts: THREE.Object3D[] = [];
    const addHeadPart = (object: THREE.Object3D): void => {
      headParts.push(object);
      group.add(object);
    };
    const neckBase = shoulder.clone().add(new THREE.Vector3(0.04, 0.04, 0));
    const headCenter = shoulder.clone().add(new THREE.Vector3(0.15 * s, 0.21 * sv, 0));
    taperTube(group, neckBase, headCenter.clone().add(new THREE.Vector3(-headR * 0.4, -headR * 0.5, 0)), chestR * 0.4, 0.045, materials.skin, 12);
    const faceScale: Record<string, [number, number, number]> = {
      oval: [1, 1.15, 0.95],
      round: [1, 1, 1],
      square: [1.02, 1, 1.02],
      heart: [0.98, 1.1, 0.9],
      long: [0.9, 1.22, 0.9],
      diamond: [0.95, 1.12, 0.92],
    };
    const fs = faceScale[config.head.faceShape] ?? faceScale.oval;
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(headR, 18, 14), materials.skin);
    headMesh.position.copy(headCenter);
    headMesh.scale.set(fs[0], fs[1], fs[2]);
    headMesh.castShadow = true;
    addHeadPart(headMesh);

    const eyeR = 0.0105 * (config.head.eyes.size / 100);
    const eyeZ = 0.034 + config.head.eyes.spacing * 0.0005;
    const eyeMat = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.3 });
    for (const side of [1, -1] as const) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(eyeR, 8, 6), eyeMat);
      eye.position.set(headCenter.x + headR * 0.82 * fs[0], headCenter.y + 0.015 * fs[1], headCenter.z + side * eyeZ * fs[2]);
      addHeadPart(eye);
      const browW = 0.052;
      const browH = 0.006 + config.head.brow.thickness * 0.00006;
      const brow = new THREE.Mesh(new RoundedBoxGeometry(0.014, browH, browW, 2, Math.min(0.0025, browH * 0.3)), materials.hair);
      brow.position.set(
        headCenter.x + headR * 0.88 * fs[0],
        headCenter.y + 0.015 + 0.032 + config.head.brow.height * 0.0006,
        headCenter.z + side * eyeZ * fs[2],
      );
      brow.rotation.x = -config.head.brow.angle * 0.35 * side;
      addHeadPart(brow);
    }
    const nose = new THREE.Mesh(
      new RoundedBoxGeometry(0.028, 0.05 * (config.head.nose.length / 50), 0.03 * (config.head.nose.width / 50), 2, 0.004),
      materials.skinDark,
    );
    nose.position.set(headCenter.x + headR * 0.94 * fs[0], headCenter.y - 0.012 * fs[1], headCenter.z);
    addHeadPart(nose);
    const mouth = new THREE.Mesh(
      new RoundedBoxGeometry(0.012, 0.009, 0.05 * (config.head.mouth.width / 50), 2, 0.0025),
      new THREE.MeshStandardMaterial({ color: '#7a3b30', roughness: 0.6 }),
    );
    mouth.position.set(headCenter.x + headR * 0.9 * fs[0], headCenter.y - 0.058 * fs[1], headCenter.z);
    mouth.rotation.x = -config.head.mouth.curve * 0.15;
    addHeadPart(mouth);

    // 发型（头盔 none 或 helmets 边缘露发）。
    const hairStyle = config.head.hairStyle;
    const showHair = hairStyle !== 'helmet-hidden';
    if (showHair) {
      const capTheta = hairStyle === 'buzz' ? 1.35 : hairStyle === 'bob' ? 1.9 : 1.5;
      const capScale = hairStyle === 'buzz' ? 1.04 : hairStyle === 'bob' ? 1.14 : 1.09;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(headR * capScale, 16, 10, 0, Math.PI * 2, 0, capTheta), materials.hair);
      cap.position.copy(headCenter);
      cap.scale.set(fs[0], fs[1], fs[2]);
      cap.castShadow = true;
      addHeadPart(cap);
      if (hairStyle === 'quiff') {
        const quiff = new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.05, 0.1, 2, 0.012), materials.hair);
        quiff.position.set(headCenter.x + headR * 0.5, headCenter.y + headR * fs[1] * 0.85, headCenter.z);
        quiff.rotation.z = 0.3;
        addHeadPart(quiff);
      } else if (hairStyle === 'ponytail') {
        const ponytail = taperTube(group, headCenter.clone().add(new THREE.Vector3(-headR * 0.8, headR * 0.3, 0)), headCenter.clone().add(new THREE.Vector3(-headR * 1.6, -headR * 1.6, 0)), 0.05, 0.02, materials.hair, 8);
        addHeadPart(ponytail);
      } else if (hairStyle === 'bun') {
        const bun = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.4, 10, 8), materials.hair);
        bun.position.set(headCenter.x - headR * 0.95, headCenter.y + headR * 0.45, headCenter.z);
        addHeadPart(bun);
      } else if (hairStyle === 'curly') {
        for (let i = 0; i < 6; i += 1) {
          const a = (i / 6) * Math.PI * 2;
          const curl = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.3, 8, 6), materials.hair);
          curl.position.set(
            headCenter.x + Math.cos(a) * headR * 0.75 * fs[0],
            headCenter.y + headR * fs[1] * 0.72,
            headCenter.z + Math.sin(a) * headR * 0.75 * fs[2],
          );
          addHeadPart(curl);
        }
      }
    }

    // 头盔款式（none = 不戴）。
    if (config.gear.helmet !== 'none') {
      const helmetR = headR * 1.14;
      const helmetGeo = new THREE.SphereGeometry(helmetR, 16, 12, 0, Math.PI * 2, 0, 1.45);
      const helmet = new THREE.Mesh(helmetGeo, materials.helmet);
      helmet.position.copy(headCenter);
      helmet.scale.set(fs[0], fs[1], fs[2]);
      helmet.castShadow = true;
      addHeadPart(helmet);
      if (config.gear.helmet === 'aero') {
        const tail = new THREE.Mesh(new THREE.SphereGeometry(helmetR * 0.5, 12, 8), materials.helmet);
        tail.position.set(headCenter.x - helmetR * 1.1, headCenter.y + helmetR * 0.25, headCenter.z);
        tail.scale.set(1.9, 0.75, 0.8);
        addHeadPart(tail);
      }
      if (config.gear.helmet === 'mtb' || config.gear.helmet === 'road') {
        const peak = new THREE.Mesh(new RoundedBoxGeometry(0.09, 0.014, 0.14, 2, 0.006), materials.helmet);
        peak.position.set(headCenter.x + helmetR * fs[0] * 0.95, headCenter.y + helmetR * fs[1] * 0.42, headCenter.z);
        peak.rotation.z = 0.12;
        addHeadPart(peak);
      }
      // 涂装联动装饰条（骑行服 usePaintLink 时取 accent 色）。
      const stripe = new THREE.Mesh(new RoundedBoxGeometry(helmetR * 1.4, 0.018, 0.02, 2, 0.004), materials.jerseyAccent);
      stripe.position.set(headCenter.x, headCenter.y + helmetR * fs[1] * 0.92, headCenter.z);
      addHeadPart(stripe);
    }

    // 头部锚点（供视角/照片生成等 P1 消费）。
    const headAnchor = new THREE.Object3D();
    headAnchor.position.copy(headCenter);
    headAnchor.name = 'rider-head-anchor';
    group.add(headAnchor);
    riderHeadAnchor = headAnchor;
    riderHeadParts = headParts;
    applyRiderHeadVisibility();

    riderGroup = group;
    group.visible = rideOn;
    bike.add(group);
    dirty = true;
  }

  function setRiderAvatar(config?: AvatarConfig | null): void {
    riderConfig = config ? normalizeAvatarConfig(config) : makeAvatarConfig('logan-club');
    buildRider();
  }

  function getRiderAnchor(name: RiderAnchorName): RiderAnchor | null {
    if (name !== 'head' || !riderHeadAnchor) return null;
    return riderHeadAnchor as unknown as RiderAnchor;
  }

  function applyRiderHeadVisibility(): void {
    const hidden = rideOn && rideCamMode === 'firstPerson';
    for (const part of riderHeadParts) part.visible = !hidden;
  }

  /** 姿态解析：pref override，否则 auto（速度 >38km/h 自动切 drops）。 */
  function resolveRidePosture(): 'hoods' | 'drops' {
    const pref = riderPrefs.posture;
    if (pref === 'hoods' || pref === 'drops') return pref;
    return rideSpeed > RIDE_AUTO_DROPS_SPEED ? 'drops' : 'hoods';
  }

  /**
   * 第一人称视点：绑定 getRiderAnchor('head') 世界变换，方向随 bike.quaternion
   * （ride 模式 rotation.y=π/2，局部 +X 前向 → 世界 -Z），天然继承摇车/颠簸姿态。
   * staticPose=true 时 bob 置零（供 0.8s 补间目标，抖动在补间结束后才叠加）。
   * 返回该模式 FOV（sunny/dusk 72°，rain 68°）。
   */
  function computeFirstPersonPose(outPos: THREE.Vector3, outTarget: THREE.Vector3, gradeDeg: number, staticPose: boolean): number {
    const posture = resolveRidePosture();
    // AC-1.2：前向校准——视点水平落在 stemEnd ±0.06m 内（任意车架/身高）。
    const frame = frameSpec(currentState.frameId);
    const calibration = rideFirstPersonForwardCalibration(frame.headX, frame.seatX, riderConfig.body.heightCm);
    const offset = rideFirstPersonEyeOffset(posture, riderPrefs.handedness, calibration);
    const forward = new THREE.Vector3(1, 0, 0).applyQuaternion(bike.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(bike.quaternion);
    const sideVec = new THREE.Vector3(0, 0, offset.side).applyQuaternion(bike.quaternion);
    const headWorld = new THREE.Vector3();
    const anchor = getRiderAnchor('head');
    if (anchor) anchor.getWorldPosition(headWorld);
    else headWorld.set(0, 1.5, -0.55); // 骑手缺失时的兜底视点（把位上方）
    outPos.copy(headWorld)
      .addScaledVector(forward, offset.forward)
      .addScaledVector(up, offset.up)
      .addScaledVector(sideVec, 1);
    const swayFactor = rideSwayInput ? 3 : 1;
    const pitchDeg = rideFirstPersonPitchDeg(gradeDeg, rideSway, Math.sin(pedalAngle), staticPose ? 0 : swayFactor, rideWeather === 'rain', reducedMotion || staticPose);
    const dirWorld = new THREE.Vector3(1, Math.tan(THREE.MathUtils.degToRad(pitchDeg)), 0).normalize().applyQuaternion(bike.quaternion);
    outTarget.copy(outPos).addScaledVector(dirWorld, 1.5);
    return rideWeather === 'rain' ? RIDE_FIRSTPERSON_FOV_RAIN : RIDE_FIRSTPERSON_FOV;
  }

  function setRiderPrefs(prefs: RiderViewPrefs): void {
    riderPrefs = {
      handedness: prefs?.handedness === 'left' ? 'left' : 'right',
      posture: prefs?.posture === 'hoods' || prefs?.posture === 'drops' ? prefs.posture : 'auto',
      defaultCamera: (RIDE_CAMERA_MODES as readonly string[]).includes(prefs?.defaultCamera as string)
        ? prefs.defaultCamera
        : 'follow',
    };
    dirty = true;
  }

  function applyPaint(paintConfig: PaintConfig): void {
    drawPaint(paint.context, paint.canvas, paintConfig);
    paint.texture.needsUpdate = true;
    if (paintConfig.material !== lastPaintMaterial) {
      drawPaintBump(paintSurface.bumpContext, paintSurface.bumpCanvas, paintConfig.material);
      paintSurface.bump.needsUpdate = true;
    }
    accentMaterial.color.set(normalizeHex(paintConfig.accent, '#e0342b'));
    logoMaterial.color.set(normalizeHex(paintConfig.logo, '#ffffff'));
    const finish = paintConfig.finish;
    paintMaterial.roughness = finish === 'matte' ? 0.72 : finish === 'metallic' ? 0.28 : finish === 'pearl' ? 0.24 : 0.16;
    paintMaterial.metalness = finish === 'metallic' ? 0.85 : finish === 'pearl' ? 0.18 : finish === 'matte' ? 0.04 : 0.05;
    paintMaterial.clearcoat = finish === 'matte' ? 0.08 : finish === 'metallic' ? 0.55 : 1;
    paintMaterial.clearcoatRoughness = finish === 'matte' ? 0.6 : finish === 'pearl' ? 0.12 : 0.08;
    paintMaterial.sheen = finish === 'pearl' ? 0.6 : 0;
    paintMaterial.sheenRoughness = 0.3;
    paintMaterial.sheenColor.set(0xffffff);
    // V3 pearl：角度变色用低强度 iridescence（厚度带 200–380nm）+ sheen 边缘柔光
    // V4 chameleon：厚度带放宽到 [200,700] 覆盖 ≥2 个色相区段
    paintMaterial.iridescence = finish === 'pearl' ? 0.65 : paintConfig.material === 'chameleon' ? 1 : 0;
    paintMaterial.iridescenceIOR = 1.35;
    paintMaterial.iridescenceThicknessRange = finish === 'pearl' ? [200, 380] : [200, 700];
    paintMaterial.bumpScale = paintConfig.material === 'crackle' ? 0.02 : 0.0015;
    // V2 metallic：程序化高频闪点法线贴图（无外部资源）
    paintMaterial.normalMap = finish === 'metallic' ? sparkleNormal : null;
    paintMaterial.normalScale.set(finish === 'metallic' ? 0.45 : 1, finish === 'metallic' ? 0.45 : 1);
    if (paintConfig.material !== lastPaintMaterial || paintConfig.finish !== lastPaintFinish) {
      paintMaterial.needsUpdate = true;
    }
    lastPaintMaterial = paintConfig.material;
    lastPaintFinish = paintConfig.finish;
    // 骑手骑行服联动当前涂装（规格 A-3：jersey.usePaintLink）。
    if (riderMaterials && riderConfig.gear.jersey.usePaintLink) {
      riderMaterials.jersey.color.set(normalizeHex(paintConfig.primary, '#e9e7e2'));
      riderMaterials.jerseyAccent.color.set(normalizeHex(paintConfig.accent, '#c8102e'));
    }
  }

  function rebuildIfNeeded(state: BuildState): void {
    let changed = false;
    // F-NEW-011 座舱配件变化：仅重建 cockpit 组（车把/码表架/码表），不影响车架/轮组/传动与骑行逻辑。
    const accessoryChanged =
      (state.handlebarId ?? null) !== (currentState.handlebarId ?? null) ||
      (state.computerId ?? null) !== (currentState.computerId ?? null) ||
      (state.mountId ?? null) !== (currentState.mountId ?? null);
    if (state.frameId !== currentState.frameId) {
      buildFrame(state.frameId);
      buildCockpit(state.frameId, state);
      changed = true;
    } else if (accessoryChanged) {
      buildCockpit(state.frameId, state);
      changed = true;
    }
    if (state.frontWheelId !== currentState.frontWheelId) {
      buildWheel(frontWheelGroup, state.frontWheelId);
      changed = true;
    }
    if (state.rearWheelId !== currentState.rearWheelId) {
      buildWheel(rearWheelGroup, state.rearWheelId);
      changed = true;
    }
    if (state.groupsetId !== currentState.groupsetId) {
      buildDrivetrain(state.groupsetId);
      changed = true;
    }
    const signature = paintSignature(state.paint);
    if (signature !== lastPaintSignature) {
      applyPaint(state.paint);
      lastPaintSignature = signature;
      changed = true;
    }
    if (changed) {
      currentState = { ...state, paint: { ...state.paint } };
      rideAero = computeSummary(currentState).attributes.aero;
      dirty = true;
    }
  }

  function tweenCamera(position: THREE.Vector3, target: THREE.Vector3): void {
    if (reducedMotion) {
      camera.position.copy(position);
      controls.target.copy(target);
      controls.update();
      cameraTween = null;
      dirty = true;
      return;
    }
    cameraTween = {
      fromPos: camera.position.clone(),
      toPos: position.clone(),
      fromTarget: controls.target.clone(),
      toTarget: target.clone(),
      elapsed: 0,
      duration: 0.65,
    };
    dirty = true;
  }

  function applyExplodeTargets(): void {
    for (const assembly of assemblies) {
      const target = mode === 'exploded'
        ? assembly.base.clone().add(assembly.exploded)
        : assembly.base;
      if (reducedMotion) assembly.group.position.copy(target);
    }
    dirty = true;
  }

  function updateAnimations(delta: number): boolean {
    let active = false;
    const factor = reducedMotion ? 1 : 1 - Math.exp(-delta * 6);
    for (const assembly of assemblies) {
      const target = mode === 'exploded'
        ? assembly.base.clone().add(assembly.exploded)
        : assembly.base;
      if (assembly.group.position.distanceToSquared(target) > 0.000001) {
        assembly.group.position.lerp(target, factor);
        active = true;
      } else {
        assembly.group.position.copy(target);
      }
    }
    if (cameraTween) {
      cameraTween.elapsed += delta;
      const t = clamp(cameraTween.elapsed / cameraTween.duration, 0, 1);
      const eased = t * t * (3 - 2 * t);
      camera.position.lerpVectors(cameraTween.fromPos, cameraTween.toPos, eased);
      controls.target.lerpVectors(cameraTween.fromTarget, cameraTween.toTarget, eased);
      if (t >= 1) cameraTween = null;
      active = true;
    }
    return active;
  }

  function resize(): void {
    if (disposed) return;
    const container = mountedContainer ?? canvas.parentElement;
    const width = Math.max(1, container?.clientWidth ?? 1);
    const height = Math.max(1, container?.clientHeight ?? 1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    dirty = true;
  }

  function renderFrame(): void {
    renderer.render(scene, camera);
    dirty = false;
  }

  function tick(now: number): void {
    if (disposed) return;
    rafId = requestAnimationFrame(tick);
    const delta = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    if (document.hidden) return;
    const animating = updateAnimations(delta);
    const weatherActive = updateWeatherTween(delta);
    const controlsChanged = controls.update();
    if (dirty || animating || weatherActive || controlsChanged || controls.autoRotate) renderFrame();
  }

  function onVisibility(): void {
    lastTime = performance.now();
    if (!document.hidden) dirty = true;
  }

  function onMotionChange(): void {
    reducedMotion = motionQuery.matches;
    controls.autoRotate = autoRotateRequested && !reducedMotion;
    if (reducedMotion && cameraTween) {
      camera.position.copy(cameraTween.toPos);
      controls.target.copy(cameraTween.toTarget);
      cameraTween = null;
    }
    if (reducedMotion && weatherTween) {
      setWeatherInstant(weatherTween.to);
    }
    applyExplodeTargets();
    dirty = true;
  }

  function onControlStart(): void {
    cameraTween = null;
  }

  function onContextLost(event: Event): void {
    event.preventDefault();
  }

  function onContextRestored(): void {
    dirty = true;
  }

  function mount(container: HTMLElement): void {
    if (disposed) return;
    mountedContainer = container;
    if (canvas.parentElement !== container) container.appendChild(canvas);
    canvas.dataset.testid = 'bike-canvas';
    resizeObserver?.disconnect();
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => resize());
      resizeObserver.observe(container);
    }
    resize();
  }

  function update(state: BuildState): void {
    if (disposed) return;
    rebuildIfNeeded(state);
  }

  function setViewMode(nextMode: ViewMode): void {
    if (disposed) return;
    const changed = mode !== nextMode;
    mode = nextMode;
    applyExplodeTargets();
    // 离开骑手机位预设时恢复默认可见性（影棚隐藏 / 骑行显示）；爆炸视图不含人物。
    if (riderGroup && !rideOn) riderGroup.visible = false;
    if (!changed) return;
    if (nextMode === 'detail') {
      tweenCamera(new THREE.Vector3(0.2, 0.8, 2.0), new THREE.Vector3(-0.45, 0.5, 0.08));
    } else if (nextMode === 'exploded') {
      tweenCamera(new THREE.Vector3(3.8, 2.4, 5.4), new THREE.Vector3(0, 0.9, 0));
    } else {
      tweenCamera(new THREE.Vector3(3.2, 2.0, 4.6), new THREE.Vector3(0, 0.82, 0));
    }
  }

  /** 摄影棚聚焦：车体五组（原 focus 语义）+ 人物四机位（AC-V.1/V.2，经 focusStudio 暴露）。 */
  function focus(part: StudioFocusPart): void {
    if (disposed) return;
    const presets: Record<StudioFocusPart, { position: THREE.Vector3; target: THREE.Vector3 }> = {
      frame: { position: new THREE.Vector3(2.8, 1.8, 4.2), target: new THREE.Vector3(0, 0.9, 0) },
      frontWheel: { position: new THREE.Vector3(1.9, 1.2, 2.4), target: FRONT_AXLE.clone() },
      rearWheel: { position: new THREE.Vector3(-0.2, 1.2, 2.4), target: REAR_AXLE.clone() },
      drivetrain: { position: new THREE.Vector3(0.2, 0.8, 2.0), target: new THREE.Vector3(-0.45, 0.5, 0.08) },
      cockpit: { position: new THREE.Vector3(1.6, 1.8, 2.2), target: new THREE.Vector3(0.55, 1.3, 0) },
      // 摄影棚人物展示机位（需求7 §2.5，AC-V.1/V.2）。
      riderFull: { position: new THREE.Vector3(2.6, 1.7, 3.4), target: new THREE.Vector3(0, 1.0, 0) },
      riderFace: { position: new THREE.Vector3(0.9, 1.62, 1.5), target: new THREE.Vector3(0, 1.55, 0) },
      riderLeg: { position: new THREE.Vector3(1.3, 0.7, 1.9), target: new THREE.Vector3(-0.3, 0.75, 0) },
      riderOnBike: { position: new THREE.Vector3(2.2, 1.5, 2.8), target: new THREE.Vector3(0, 1.05, 0) },
    };
    const preset = presets[part];
    // 人物机位在影棚下临时显示骑手（爆炸视图除外）；其他机位恢复默认可见性。
    const isRiderPreset = part === 'riderFull' || part === 'riderFace' || part === 'riderLeg' || part === 'riderOnBike';
    if (isRiderPreset) {
      if (!riderGroup) buildRider();
      if (riderGroup) riderGroup.visible = mode !== 'exploded';
    } else if (riderGroup && !rideOn) {
      riderGroup.visible = false;
    }
    const target = preset.target.clone();
    if (mode === 'exploded' && part !== 'frame') {
      const assembly = assemblies.find((item) =>
        (part === 'frontWheel' && item.group === frontWheelGroup) ||
        (part === 'rearWheel' && item.group === rearWheelGroup) ||
        (part === 'drivetrain' && item.group === drivetrainGroup) ||
        (part === 'cockpit' && item.group === cockpitGroup));
      if (assembly) target.add(assembly.exploded);
    }
    tweenCamera(preset.position, target);
  }

  function setAutoRotate(enabled: boolean): void {
    autoRotateRequested = enabled;
    controls.autoRotate = enabled && !reducedMotion;
    dirty = true;
  }

  function buildRoad(): void {
    if (roadGroup) return;
    const road = new THREE.Group();
    let seed = 987654321;
    const rand = (): number => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    roadTextures = makeAsphaltTextures();
    roadTextures.map.anisotropy = maxAnisotropy;
    roadTextures.roughnessMap.anisotropy = maxAnisotropy;
    roadTextures.normalMap.anisotropy = maxAnisotropy;
    const asphalt = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 300),
      new THREE.MeshStandardMaterial({
        map: roadTextures.map,
        normalMap: roadTextures.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: roadTextures.roughnessMap,
        roughness: 1,
      }),
    );
    asphalt.rotation.x = -Math.PI / 2;
    asphalt.position.set(0, -0.002, -80);
    asphalt.receiveShadow = true;
    road.add(asphalt);
    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 300),
      new THREE.MeshStandardMaterial({ color: 0x5d7f4e, roughness: 1 }),
    );
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(0, -0.01, -80);
    grass.receiveShadow = true;
    road.add(grass);
    // Road paint is a painted marking: flat instanced planes instead of thick slab
    // boxes (75 dashes still one draw call, 2 triangles each).
    // 现实还原规格 §3.3：虚线段长 2m、间隔 4m（周期 6m）、线宽 0.12m
    const dashGeo = new THREE.PlaneGeometry(0.12, 2.0);
    dashGeo.rotateX(-Math.PI / 2);
    const dashMat = new THREE.MeshStandardMaterial({ color: 0xe5c53a, roughness: 0.7 });
    // 50 dashes merged into one InstancedMesh: 50 draw calls -> 1.
    const dashes = new THREE.InstancedMesh(dashGeo, dashMat, 50);
    const dashMatrix = new THREE.Matrix4();
    for (let i = 0; i < 50; i += 1) {
      dashMatrix.makeTranslation(0, 0.003, -i * 6);
      dashes.setMatrixAt(i, dashMatrix);
    }
    dashes.instanceMatrix.needsUpdate = true;
    road.add(dashes);
    // 现实还原规格 §3.3：两车道 7m（边缘线 ±3.5m）、边缘线宽 0.16m、路缘石高 0.12m
    const edgeGeo = new THREE.PlaneGeometry(0.16, 300);
    edgeGeo.rotateX(-Math.PI / 2);
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0xf0f0f2, roughness: 0.8 });
    const curbGeo = new RoundedBoxGeometry(0.20, 0.12, 300, 2, 0.02);
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x9a9a9c, roughness: 0.9 });
    for (const side of [-1, 1]) {
      const edge = new THREE.Mesh(edgeGeo, edgeMat);
      edge.position.set(side * 3.5, 0.003, -80);
      road.add(edge);
      const curb = new THREE.Mesh(curbGeo, curbMat);
      curb.position.set(side * 3.72, 0.06, -80);
      curb.receiveShadow = true;
      road.add(curb);
    }
    const trunkGeo = new THREE.CylinderGeometry(0.09, 0.12, 1.6, 12);
    const leafGeo = new THREE.SphereGeometry(1.1, 16, 12);
    // Vertex noise breaks the low-poly sphere silhouette (audit T11).
    {
      let nSeed = 555555;
      const nRandom = (): number => {
        nSeed = (Math.imul(nSeed, 1664525) + 1013904223) >>> 0;
        return nSeed / 4294967296;
      };
      const leafPos = leafGeo.getAttribute('position');
      for (let i = 0; i < leafPos.count; i += 1) {
        leafPos.setXYZ(
          i,
          leafPos.getX(i) + (nRandom() - 0.5) * 0.16,
          leafPos.getY(i) + (nRandom() - 0.5) * 0.16,
          leafPos.getZ(i) + (nRandom() - 0.5) * 0.16,
        );
      }
      leafPos.needsUpdate = true;
      leafGeo.computeVertexNormals();
    }
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 1 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3e6140, roughness: 1 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x53794c, roughness: 1 });
    for (let i = 0; i < 38; i += 1) {
      for (const side of [-1, 1]) {
        const tree = new THREE.Group();
        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.y = 0.8;
        tree.add(trunk);
        const leaf1 = new THREE.Mesh(leafGeo, leafMat);
        leaf1.position.y = 2.1;
        leaf1.scale.set(1, 1.1, 1);
        tree.add(leaf1);
        const leaf2 = new THREE.Mesh(leafGeo, leafMat2);
        leaf2.position.set(0.4, 1.7, 0.2);
        leaf2.scale.setScalar(0.7);
        tree.add(leaf2);
        // 现实还原规格 §3.4：成年行道树 6–12m（基础树高约 3.2m × 1.9–3.7）
        tree.position.set(side * (5.2 + rand() * 4.5), 0, -i * 8 - rand() * 3);
        tree.scale.setScalar(1.9 + rand() * 1.8);
        road.add(tree);
      }
    }
    // 现实还原规格 §3.4 环境要素：波形梁护栏（路侧 ~0.5m，梁高 ~0.62–0.75m）
    const railMat = new THREE.MeshStandardMaterial({ color: 0x9aa4ab, roughness: 0.45, metalness: 0.55 });
    const postGeo = new THREE.BoxGeometry(0.08, 0.72, 0.08);
    const railBeamGeo = new THREE.BoxGeometry(0.06, 0.30, 300);
    for (const side of [-1, 1]) {
      const beam = new THREE.Mesh(railBeamGeo, railMat);
      beam.position.set(side * 4.15, 0.62, -80);
      road.add(beam);
      const posts = new THREE.InstancedMesh(postGeo, railMat, 76);
      const postMatrix = new THREE.Matrix4();
      for (let i = 0; i < 76; i += 1) {
        postMatrix.makeTranslation(side * 4.15, 0.36, -2 - i * 4);
        posts.setMatrixAt(i, postMatrix);
      }
      posts.instanceMatrix.needsUpdate = true;
      road.add(posts);
    }
    // 标志牌：每 100m 一块（3 块），立柱 + 蓝底白边矩形牌
    const signPoleGeo = new THREE.CylinderGeometry(0.035, 0.035, 2.4, 10);
    const signPoleMat = new THREE.MeshStandardMaterial({ color: 0x8f9aa3, roughness: 0.5, metalness: 0.5 });
    const signBoardMat = new THREE.MeshStandardMaterial({ color: 0x2f6fb0, roughness: 0.5 });
    const signInnerMat = new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: 0.6 });
    const signBoardGeo = new RoundedBoxGeometry(0.62, 0.62, 0.03, 2, 0.03);
    const signInnerGeo = new RoundedBoxGeometry(0.46, 0.46, 0.035, 2, 0.03);
    for (const z of [-24, -124, -224]) {
      const sign = new THREE.Group();
      const pole = new THREE.Mesh(signPoleGeo, signPoleMat);
      pole.position.y = 1.2;
      sign.add(pole);
      const board = new THREE.Mesh(signBoardGeo, signBoardMat);
      board.position.set(0, 2.15, 0.02);
      sign.add(board);
      const inner = new THREE.Mesh(signInnerGeo, signInnerMat);
      inner.position.set(0, 2.15, 0.03);
      sign.add(inner);
      sign.position.set(4.75, 0, z);
      road.add(sign);
    }
    // 远景建筑剪影：低模盒体带（16–30m 外侧，受场景雾影响）
    const buildingMat = new THREE.MeshStandardMaterial({ color: 0x4a5563, roughness: 0.95, metalness: 0.05 });
    const buildingGeo = new THREE.BoxGeometry(1, 1, 1);
    const buildingCount = 28;
    const buildings = new THREE.InstancedMesh(buildingGeo, buildingMat, buildingCount);
    const bMatrix = new THREE.Matrix4();
    const bPos = new THREE.Vector3();
    const bScale = new THREE.Vector3();
    const bQuat = new THREE.Quaternion();
    for (let i = 0; i < buildingCount; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const width = 3 + rand() * 5;
      const depth = 3 + rand() * 5;
      const height = 8 + rand() * 20;
      bPos.set(side * (16 + rand() * 14), height / 2, -8 - Math.floor(i / 2) * 12 - rand() * 6);
      bScale.set(width, height, depth);
      bMatrix.compose(bPos, bQuat, bScale);
      buildings.setMatrixAt(i, bMatrix);
    }
    buildings.instanceMatrix.needsUpdate = true;
    road.add(buildings);
    roadGroup = road;
    road.visible = false;
    scene.add(road);
  }

  function setRideMode(on: boolean): void {
    if (disposed || on === rideOn) return;
    rideOn = on;
    if (on) {
      buildRoad();
      studioCamPos.copy(camera.position);
      studioCamTarget.copy(controls.target);
      if (roadGroup) roadGroup.visible = true;
      if (!riderGroup) buildRider();
      else riderGroup.visible = true;
      floor.visible = false;
      shadowCatcher.visible = false;
      contact.visible = false;
      setWeatherInstant(RIDE_WEATHER_PRESETS[rideWeather]);
      bike.rotation.order = 'YXZ';
      bike.rotation.set(0, Math.PI / 2, 0);
      bike.position.set(0, 0, 0);
      controls.enabled = false;
      controls.autoRotate = false;
      // Ride mode keeps the key shadow, tightened to the bike bounds (audit T13).
      key.castShadow = true;
      key.shadow.camera.left = -2.2;
      key.shadow.camera.right = 2.2;
      key.shadow.camera.top = 3;
      key.shadow.camera.bottom = -0.5;
      key.shadow.camera.updateProjectionMatrix();
      rideSpeed = 0;
      rideT = 0;
      rideDist = 0;
      rideEnergy = 100;
      rideHr = 98;
      rideSway = 0;
      pedalAngle = 0;
      wheelAngle = 0;
      rideSwayInput = false;
      rideCamTween = null;
      overtakeTween = null;
      overtakeCooldown = 0;
      rideWasDrafting = false;
      rideCamMode = 'follow';
      lastTelemetry = emptyTelemetry();
      rideCamPos.set(-2.7, 1.6, 4.4);
      rideCamTarget.set(0, 0.62, -0.6);
      camera.position.copy(rideCamPos);
      controls.target.copy(rideCamTarget);
      applyRiderHeadVisibility();
    } else {
      if (roadGroup) roadGroup.visible = false;
      if (riderGroup) riderGroup.visible = false;
      key.color.setHex(0xffffff);
      floor.visible = true;
      shadowCatcher.visible = true;
      contact.visible = true;
      scene.background = backgroundTexture;
      scene.fog = studioFog;
      hemi.intensity = 0.25;
      key.intensity = 2.4;
      fill.intensity = 0.6;
      rim.intensity = 0.4;
      bike.rotation.order = 'XYZ';
      bike.rotation.set(0, 0, 0);
      bike.position.set(0, 0, 0);
      frontWheelGroup.rotation.z = 0;
      rearWheelGroup.rotation.z = 0;
      chainringMeshes.forEach((ring) => { ring.rotation.z = 0; });
      controls.enabled = true;
      key.castShadow = true;
      key.shadow.camera.left = -3;
      key.shadow.camera.right = 3;
      key.shadow.camera.top = 3;
      key.shadow.camera.bottom = -1;
      key.shadow.camera.updateProjectionMatrix();
      weatherTween = null;
      camera.position.copy(studioCamPos);
      controls.target.copy(studioCamTarget);
      camera.fov = RIDE_STUDIO_FOV;
      camera.updateProjectionMatrix();
      applyRiderHeadVisibility();
      controls.update();
    }
    dirty = true;
  }

  function setRideCamera(i: number): void {
    setRideCameraMode(rideCameraModeFromIndex(i));
  }

  /** 当前组套 vmax（随气动值），供 rideTick 与 setRideCameraMode 共用（AC-3.2）。 */
  function currentVmax(): number {
    const spec = rideSpec(currentState.groupsetId);
    const aeroNorm = clamp((rideAero - 70) / 30, 0, 1);
    return spec.vmax * (0.9 + aeroNorm * 0.2);
  }

  /**
   * 需求7 首选入口：三态骑行相机切换。
   * ride 模式下 0.8s smoothstep 补间（位置+target+FOV 同插值），reducedMotion 硬切；
   * 补间期间再次切换从当前插值位置重新起算（fromPos = camera.position）。
   */
  function setRideCameraMode(mode: RideCameraMode): void {
    if (disposed) return;
    if (!(RIDE_CAMERA_MODES as readonly string[]).includes(mode)) return;
    if (mode === rideCamMode) return;
    rideCamMode = mode;
    rideCamTween = null;
    // 视角切换打断超车镜头；置冷却防止松手后立即连环触发（AC-3.4）。
    if (overtakeTween) {
      overtakeTween = null;
      overtakeCooldown = RIDE_OVERTAKE_COOLDOWN;
    }
    applyRiderHeadVisibility();
    if (rideOn) {
      const toPos = new THREE.Vector3();
      const toTarget = new THREE.Vector3();
      let toFov = RIDE_STUDIO_FOV;
      if (mode === 'follow') {
        toPos.set(-2.7, 1.6, 4.4);
        toTarget.set(0, 0.62, -0.6);
        toFov = rideFollowFov(rideSpeed, currentVmax());
      } else if (mode === 'front') {
        toPos.set(3.8, 1.35, 1.4);
        toTarget.set(0, 0.7, 0);
      } else {
        toFov = computeFirstPersonPose(toPos, toTarget, 0, true);
      }
      if (reducedMotion) {
        camera.position.copy(toPos);
        controls.target.copy(toTarget);
        camera.fov = toFov;
        camera.updateProjectionMatrix();
      } else {
        rideCamTween = {
          fromPos: camera.position.clone(),
          toPos,
          fromTarget: controls.target.clone(),
          toTarget,
          fromFov: camera.fov,
          toFov,
          elapsed: 0,
          duration: RIDE_CAMERA_TWEEN_DURATION,
        };
      }
    }
    dirty = true;
  }

  function setRideWeather(weather: 'sunny' | 'dusk' | 'rain'): void {
    if (rideWeather === weather) return;
    rideWeather = weather;
    if (rideOn) applyRideWeather();
  }

  function rideTick(dt: number, input: RideInput): RideTelemetry {
    if (disposed || !rideOn) return lastTelemetry;
    const step = clamp(dt, 0, 0.08);
    const spec = rideSpec(currentState.groupsetId);
    const aeroNorm = clamp((rideAero - 70) / 30, 0, 1);
    const vmax = currentVmax();
    const acc = spec.acc * (0.9 + aeroNorm * 0.2);
    rideT += step;
    const accelInput = input.throttle ? acc * 9.5 * (1 - rideSpeed / vmax) : 0;
    // F-NEW-006：雨夜制动减速度 /1.3（制动距离 ×1.3）；高侧风横向扰动见下。
    const wheelCrosswind = WHEELSETS.find((w) => w.id === currentState.frontWheelId)?.crosswind ?? '中';
    const weatherPhysics = computeWeatherPhysics(rideSpeed, wheelCrosswind, rideWeather, rideT, reducedMotion);
    rideSpeed += (accelInput - (input.brake ? 16 * weatherPhysics.brakeFactor : 0) - (input.throttle ? 0 : 1.1)) * step;
    rideSpeed = clamp(rideSpeed, 0, vmax);
    rideDist += (rideSpeed / 3600) * step;
    rideEnergy = Math.max(5, rideEnergy - step * (input.throttle ? 0.5 : 0.25));
    rideHr = Math.round(96 + rideSpeed * 1.15);
    const v = rideSpeed;
    const move = (v / 3.6) * step;
    if (roadGroup) roadGroup.position.z = (roadGroup.position.z + move) % 4;
    wheelAngle += move / 0.668;
    frontWheelGroup.rotation.z = -wheelAngle;
    rearWheelGroup.rotation.z = -wheelAngle;
    pedalAngle += move * 2.4;
    chainringMeshes.forEach((ring) => { ring.rotation.z = -pedalAngle; });
    rideSway += step * (v > 1 ? 4 : 0);
    rideSwayInput = input.sway;
    const swayAmp = (input.sway ? 0.07 : 0.016) * (reducedMotion ? 0.3 : 1);
    bike.rotation.x = Math.sin(rideSway) * swayAmp;
    bike.position.y = Math.abs(Math.sin(rideSway * 2)) * 0.004;
    // F-NEW-006：前轮 crosswind=高 且 v>40 时横向偏移（≤0.3m，reducedMotion 不动）。
    bike.position.z = weatherPhysics.lateralOffset;
    const gradeDeg = Math.round(Math.sin(rideT * 0.05) * 2);
    let targetFov = RIDE_STUDIO_FOV;
    if (rideCamMode === 'follow') {
      rideCamPos.set(-2.7, 1.6, 4.4);
      // AC-3.3：跟随镜头随摇车同频侧向偏摆（≤0.3m，与车体 sway 同源 sin(rideSway)）。
      const cameraSwayAmp = (input.sway ? 0.22 : 0.05) * (reducedMotion ? 0.3 : 1);
      rideCamPos.x += Math.sin(rideSway) * cameraSwayAmp;
      rideCamTarget.set(0, 0.62, -0.6);
      // AC-3.2：跟随视角 FOV 随速度连续过渡 40→52°。
      targetFov = rideFollowFov(v, vmax);
    } else if (rideCamMode === 'front') {
      rideCamPos.set(3.8, 1.35, 1.4);
      rideCamTarget.set(0, 0.7, 0);
    } else {
      // 第一人称：每帧绑定骑手头部锚点世界变换（含俯仰抖动；补间结束后才叠加）。
      targetFov = computeFirstPersonPose(rideCamPos, rideCamTarget, gradeDeg, false);
    }
    // AC-3.4：超车镜头触发——脱离跟车（上帧跟车、本帧加速）且速度 >35km/h；
    // 跟随模式专属、补间期间不触发、20s 冷却、reducedMotion 完全禁用。
    overtakeCooldown = Math.max(0, overtakeCooldown - step);
    if (
      rideCamMode === 'follow' && !reducedMotion && !rideCamTween && !overtakeTween &&
      overtakeCooldown <= 0 && rideWasDrafting && v > RIDE_OVERTAKE_MIN_SPEED && input.throttle
    ) {
      overtakeTween = { elapsed: 0 };
      camera.position.set(RIDE_OVERTAKE_POS.x, RIDE_OVERTAKE_POS.y, RIDE_OVERTAKE_POS.z);
    }
    // 上帧「跟车中」快照：v>20 且未加速（下帧作为触发判据）。
    rideWasDrafting = !input.throttle && v > 20;
    if (rideCamTween) {
      // 0.8s smoothstep：位置、target 与 FOV 共用同一 t（规格 AC-S.1/S.2）。
      const tween = rideCamTween;
      tween.elapsed += step;
      const t = clamp(tween.elapsed / tween.duration, 0, 1);
      const eased = t * t * (3 - 2 * t);
      camera.position.lerpVectors(tween.fromPos, tween.toPos, eased);
      controls.target.lerpVectors(tween.fromTarget, tween.toTarget, eased);
      camera.fov = tween.fromFov + (tween.toFov - tween.fromFov) * eased;
      camera.updateProjectionMatrix();
      if (t >= 1) rideCamTween = null;
    } else if (rideCamMode === 'firstPerson') {
      camera.position.copy(rideCamPos);
      controls.target.copy(rideCamTarget);
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    } else {
      const follow = reducedMotion ? 1 : 1 - Math.exp(-step * 4);
      if (overtakeTween && rideCamMode === 'follow') {
        // 超车回位：1.2s smoothstep 从超车机位回到常规跟拍位（target 正常跟随）。
        overtakeTween.elapsed += step;
        const t = clamp(overtakeTween.elapsed / RIDE_OVERTAKE_DURATION, 0, 1);
        camera.position.lerpVectors(
          new THREE.Vector3(RIDE_OVERTAKE_POS.x, RIDE_OVERTAKE_POS.y, RIDE_OVERTAKE_POS.z),
          rideCamPos,
          rideOvertakeReturnFactor(t),
        );
        if (t >= 1) {
          overtakeTween = null;
          overtakeCooldown = RIDE_OVERTAKE_COOLDOWN;
        }
      } else {
        camera.position.lerp(rideCamPos, follow);
      }
      controls.target.lerp(rideCamTarget, follow);
      // FOV 向目标阻尼收敛（速度自适应 40→52；front 40），连续无单帧跳变。
      if (Math.abs(camera.fov - targetFov) > 0.01) {
        camera.fov += (targetFov - camera.fov) * follow;
        if (Math.abs(camera.fov - targetFov) <= 0.01) camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }
    }
    lastTelemetry = {
      speed: v,
      cadence: Math.round(v * 1.85),
      power: Math.round(v * v * 0.115),
      time: rideT,
      dist: rideDist,
      energy: rideEnergy,
      hr: rideHr,
      gap: 4.6 - Math.min(4, v * 0.05),
      state: input.sway ? '摇 车' : v > 35 ? '领 骑' : v > 1 ? '巡 航' : '准 备',
      rank: v > 40 ? 1 : v > 32 ? 2 : v > 24 ? 4 : v > 12 ? 6 : v > 1 ? 9 : 12,
      riders: 12,
      grade: gradeDeg,
      camera: rideCameraModeIndex(rideCamMode),
      drafting: v > 20,
    };
    dirty = true;
    return lastTelemetry;
  }

  function snapshot(): string {
    if (disposed) return '';
    resize();
    renderFrame();
    return canvas.toDataURL('image/png');
  }

  function getCanvas(): HTMLCanvasElement {
    return canvas;
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(rafId);
    resizeObserver?.disconnect();
    resizeObserver = null;
    document.removeEventListener('visibilitychange', onVisibility);
    motionQuery.removeEventListener('change', onMotionChange);
    controls.removeEventListener('start', onControlStart);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    canvas.removeEventListener('webglcontextrestored', onContextRestored);
    controls.dispose();

    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    scene.traverse((object: THREE.Object3D) => {
      const mesh = object as THREE.Mesh;
      if (mesh.geometry) geometries.add(mesh.geometry);
      const instanced = object as THREE.InstancedMesh;
      if (instanced.isInstancedMesh) instanced.dispose();
      if (mesh.material) {
        if (Array.isArray(mesh.material)) mesh.material.forEach((material: THREE.Material) => materials.add(material));
        else materials.add(mesh.material);
      }
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    paint.texture.dispose();
    logoTexture.dispose();
    paintSurface.bump.dispose();
    paintSurface.roughness.dispose();
    sparkleNormal.dispose();
    brushedRoughness.dispose();
    groupBrushed.dispose();
    cassetteBrushed.dispose();
    spokeBrushed.dispose();
    carbonMaps.map.dispose();
    carbonMaps.roughnessMap.dispose();
    if (roadTextures) {
      roadTextures.map.dispose();
      roadTextures.roughnessMap.dispose();
      roadTextures.normalMap.dispose();
    }
    backgroundTexture.dispose();
    floorTexture.dispose();
    contactTexture.dispose();
    environmentTarget?.dispose();
    renderer.renderLists.dispose();
    renderer.dispose();
    canvas.remove();
    mountedContainer = null;
  }

  buildFrame(currentState.frameId);
  buildWheel(frontWheelGroup, currentState.frontWheelId);
  buildWheel(rearWheelGroup, currentState.rearWheelId);
  buildDrivetrain(currentState.groupsetId);
  buildCockpit(currentState.frameId, currentState);
  applyPaint(currentState.paint);
  lastPaintSignature = paintSignature(currentState.paint);
  rideAero = computeSummary(currentState).attributes.aero;

  document.addEventListener('visibilitychange', onVisibility);
  motionQuery.addEventListener('change', onMotionChange);
  controls.addEventListener('start', onControlStart);
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);
  controls.autoRotate = false;
  rafId = requestAnimationFrame(tick);
  window.setTimeout(() => {
    if (disposed) return;
    ensureEnvironment();
    dirty = true;
  }, 0);

  return { mount, update, setViewMode, focus, focusStudio: focus, setAutoRotate, resize, snapshot, getCanvas, dispose, setRideMode, rideTick, setRideWeather, setRideCamera, setRideCameraMode, setRiderAvatar, getRiderAnchor, setRiderPrefs };
}
