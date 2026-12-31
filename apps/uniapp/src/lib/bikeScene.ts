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
  BikeController,
  BuildState,
  FocusPart,
  PaintConfig,
  RideInput,
  RideTelemetry,
  ViewMode,
} from './types';
import { computeSummary } from './store';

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

function frameSpec(id: string): FrameSpec {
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
  // 2x supersampled: 1024x192 backing store, 512x96 drawing space.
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
  const canvas = renderer.domElement;
  canvas.dataset.testid = 'bike-canvas';
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.touchAction = 'none';

  const scene = new THREE.Scene();
  const backgroundTexture = makeRadialTexture('#171221', '#060608');
  scene.background = backgroundTexture;
  backgroundTexture.anisotropy = Math.max(8, renderer.capabilities.getMaxAnisotropy());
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
  floorTexture.anisotropy = Math.max(8, renderer.capabilities.getMaxAnisotropy());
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
  contactTexture.anisotropy = Math.max(8, renderer.capabilities.getMaxAnisotropy());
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
  paint.texture.anisotropy = Math.max(8, renderer.capabilities.getMaxAnisotropy());
  const logoTexture = makeLogoTexture();
  logoTexture.anisotropy = Math.max(8, renderer.capabilities.getMaxAnisotropy());
  const paintSurface = makePaintSurfaceMaps();
  paintSurface.bump.anisotropy = Math.max(8, renderer.capabilities.getMaxAnisotropy());
  paintSurface.roughness.anisotropy = Math.max(8, renderer.capabilities.getMaxAnisotropy());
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
  brushedRoughness.anisotropy = Math.max(8, renderer.capabilities.getMaxAnisotropy());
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
  carbonMaps.map.anisotropy = Math.max(8, renderer.capabilities.getMaxAnisotropy());
  carbonMaps.roughnessMap.anisotropy = Math.max(8, renderer.capabilities.getMaxAnisotropy());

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
  let rideCam = 0;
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
  let roadTextures: {
    map: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
    normalMap: THREE.CanvasTexture;
  } | null = null;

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
    rain: { bg: 0x5d6b74, fogNear: 7, fogFar: 26, hemi: 0.5, keyColor: 0xbcc8d6, key: 1.15, fill: 0.4, rim: 0.15, wind: 3.8 },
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
    if (reducedMotion) {
      // D1: reduced motion jumps straight to the end state instead of sweeping.
      setWeatherInstant(tween.to);
      dirty = true;
      return true;
    }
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
    for (const offset of [-0.06, 0.06]) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.012, 48), accentMaterial);
      ring.position.copy(bottleCenter).addScaledVector(downDir, offset);
      ring.quaternion.setFromUnitVectors(UP, downDir);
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
    // Rounded link plates + instanced pin barrels (kept as two InstancedMeshes so
    // 120 links still cost only 2 draw calls).
    const linkGeometry = new RoundedBoxGeometry(0.018, 0.008, 0.011, 1, 0.002);
    const links = new THREE.InstancedMesh(linkGeometry, cassetteMaterial, 120);
    const linkPinGeometry = new THREE.CylinderGeometry(0.0022, 0.0022, 0.012, 10);
    const linkPins = new THREE.InstancedMesh(linkPinGeometry, spokeMaterial, 120);
    const matrix = new THREE.Matrix4();
    const linkPinMatrix = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const linkPinQuat = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(0, 0, 1));
    const xAxis = new THREE.Vector3(1, 0, 0);
    for (let i = 0; i < 120; i += 1) {
      const t = i / 120;
      const point = chainCurve.getPointAt(t);
      const tangent = chainCurve.getTangentAt(t).normalize();
      quat.setFromUnitVectors(xAxis, tangent);
      matrix.compose(point, quat, new THREE.Vector3(1, 1, 1));
      links.setMatrixAt(i, matrix);
      linkPinMatrix.compose(point, linkPinQuat, new THREE.Vector3(1, 1, 1));
      linkPins.setMatrixAt(i, linkPinMatrix);
    }
    links.instanceMatrix.needsUpdate = true;
    linkPins.instanceMatrix.needsUpdate = true;
    links.castShadow = true;
    drivetrainGroup.add(links);
    drivetrainGroup.add(linkPins);
  }

  function buildCockpit(frameId: string): void {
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
    tubeBetween(
      cockpitGroup,
      new THREE.Vector3(stemEnd.x, stemEnd.y, -0.2),
      new THREE.Vector3(stemEnd.x, stemEnd.y, 0.2),
      0.017,
      rubberMaterial,
      16,
    );
    // Bar-tape wrap on the tops: smooth 32-segment cylindrical bands (no faceted
    // 8-segment torus rings in close-up).
    const tapeGeo = new THREE.CylinderGeometry(0.0195, 0.0195, 0.032, 32);
    for (let i = 0; i < 9; i += 1) {
      const z = -0.16 + i * 0.04;
      const wrap = new THREE.Mesh(tapeGeo, tapeMaterial);
      wrap.rotation.x = Math.PI / 2;
      wrap.position.set(stemEnd.x, stemEnd.y, z);
      cockpitGroup.add(wrap);
    }
    for (const side of [-1, 1]) {
      const z = side * 0.2;
      const dropPoints = [
        new THREE.Vector3(stemEnd.x, stemEnd.y, z),
        new THREE.Vector3(stemEnd.x + 0.12, stemEnd.y - 0.01, z + side * 0.01),
        new THREE.Vector3(stemEnd.x + 0.18, stemEnd.y - 0.1, z + side * 0.01),
        new THREE.Vector3(stemEnd.x + 0.14, stemEnd.y - 0.22, z + side * 0.01),
        new THREE.Vector3(stemEnd.x + 0.02, stemEnd.y - 0.24, z + side * 0.01),
      ];
      const curve = new THREE.CatmullRomCurve3(dropPoints);
      const bar = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.017, 12, false), rubberMaterial);
      bar.castShadow = true;
      cockpitGroup.add(bar);
      // Bar-tape wrap segments following the drop curve.
      for (let i = 1; i <= 10; i += 1) {
        const t = i / 11;
        const wrap = new THREE.Mesh(tapeGeo, tapeMaterial);
        wrap.position.copy(curve.getPointAt(t));
        wrap.quaternion.setFromUnitVectors(UP, curve.getTangentAt(t).normalize());
        cockpitGroup.add(wrap);
      }
      box(cockpitGroup, [0.06, 0.09, 0.035], [stemEnd.x + 0.1, stemEnd.y - 0.04, z], rubberMaterial, -0.25);
      tubeBetween(
        cockpitGroup,
        new THREE.Vector3(stemEnd.x + 0.12, stemEnd.y - 0.06, z),
        new THREE.Vector3(stemEnd.x + 0.15, stemEnd.y - 0.16, z),
        0.008,
        carbonMaterial,
        8,
      );
    }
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
    paintMaterial.iridescence = paintConfig.material === 'chameleon' ? 1 : 0;
    paintMaterial.iridescenceIOR = 1.35;
    paintMaterial.iridescenceThicknessRange = [120, 480];
    paintMaterial.bumpScale = paintConfig.material === 'crackle' ? 0.012 : 0.0015;
    if (paintConfig.material !== lastPaintMaterial || paintConfig.finish !== lastPaintFinish) {
      paintMaterial.needsUpdate = true;
    }
    lastPaintMaterial = paintConfig.material;
    lastPaintFinish = paintConfig.finish;
  }

  function rebuildIfNeeded(state: BuildState): void {
    let changed = false;
    if (state.frameId !== currentState.frameId) {
      buildFrame(state.frameId);
      buildCockpit(state.frameId);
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
    if (!changed) return;
    if (nextMode === 'detail') {
      tweenCamera(new THREE.Vector3(0.2, 0.8, 2.0), new THREE.Vector3(-0.45, 0.5, 0.08));
    } else if (nextMode === 'exploded') {
      tweenCamera(new THREE.Vector3(3.8, 2.4, 5.4), new THREE.Vector3(0, 0.9, 0));
    } else {
      tweenCamera(new THREE.Vector3(3.2, 2.0, 4.6), new THREE.Vector3(0, 0.82, 0));
    }
  }

  function focus(part: FocusPart): void {
    if (disposed) return;
    const presets: Record<FocusPart, { position: THREE.Vector3; target: THREE.Vector3 }> = {
      frame: { position: new THREE.Vector3(2.8, 1.8, 4.2), target: new THREE.Vector3(0, 0.9, 0) },
      frontWheel: { position: new THREE.Vector3(1.9, 1.2, 2.4), target: FRONT_AXLE.clone() },
      rearWheel: { position: new THREE.Vector3(-0.2, 1.2, 2.4), target: REAR_AXLE.clone() },
      drivetrain: { position: new THREE.Vector3(0.2, 0.8, 2.0), target: new THREE.Vector3(-0.45, 0.5, 0.08) },
      cockpit: { position: new THREE.Vector3(1.6, 1.8, 2.2), target: new THREE.Vector3(0.55, 1.3, 0) },
    };
    const preset = presets[part];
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
    roadTextures.map.anisotropy = Math.max(8, renderer.capabilities.getMaxAnisotropy());
    roadTextures.roughnessMap.anisotropy = Math.max(8, renderer.capabilities.getMaxAnisotropy());
    roadTextures.normalMap.anisotropy = Math.max(8, renderer.capabilities.getMaxAnisotropy());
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
    const dashGeo = new THREE.PlaneGeometry(0.09, 1.4);
    dashGeo.rotateX(-Math.PI / 2);
    const dashMat = new THREE.MeshStandardMaterial({ color: 0xe5c53a, roughness: 0.7 });
    // 75 dashes merged into one InstancedMesh: 75 draw calls -> 1 (audit T15).
    const dashes = new THREE.InstancedMesh(dashGeo, dashMat, 75);
    const dashMatrix = new THREE.Matrix4();
    for (let i = 0; i < 75; i += 1) {
      dashMatrix.makeTranslation(0, 0.003, -i * 4);
      dashes.setMatrixAt(i, dashMatrix);
    }
    dashes.instanceMatrix.needsUpdate = true;
    road.add(dashes);
    const edgeGeo = new THREE.PlaneGeometry(0.1, 300);
    edgeGeo.rotateX(-Math.PI / 2);
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0xf0f0f2, roughness: 0.8 });
    const curbGeo = new RoundedBoxGeometry(0.18, 0.06, 300, 2, 0.012);
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x9a9a9c, roughness: 0.9 });
    for (const side of [-1, 1]) {
      const edge = new THREE.Mesh(edgeGeo, edgeMat);
      edge.position.set(side * 2.4, 0.003, -80);
      road.add(edge);
      const curb = new THREE.Mesh(curbGeo, curbMat);
      curb.position.set(side * 2.62, 0.02, -80);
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
        tree.position.set(side * (4.6 + rand() * 4.5), 0, -i * 8 - rand() * 3);
        tree.scale.setScalar(0.8 + rand() * 0.7);
        road.add(tree);
      }
    }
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
      lastTelemetry = emptyTelemetry();
      rideCamPos.set(-2.7, 1.6, 4.4);
      rideCamTarget.set(0, 0.62, -0.6);
      camera.position.copy(rideCamPos);
      controls.target.copy(rideCamTarget);
    } else {
      if (roadGroup) roadGroup.visible = false;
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
      controls.update();
    }
    dirty = true;
  }

  function setRideCamera(i: number): void {
    rideCam = ((Math.round(i) % 2) + 2) % 2;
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
    const vmax = spec.vmax * (0.9 + aeroNorm * 0.2);
    const acc = spec.acc * (0.9 + aeroNorm * 0.2);
    rideT += step;
    const accelInput = input.throttle ? acc * 9.5 * (1 - rideSpeed / vmax) : 0;
    rideSpeed += (accelInput - (input.brake ? 16 : 0) - (input.throttle ? 0 : 1.1)) * step;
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
    const swayAmp = (input.sway ? 0.07 : 0.016) * (reducedMotion ? 0.3 : 1);
    bike.rotation.x = Math.sin(rideSway) * swayAmp;
    bike.position.y = Math.abs(Math.sin(rideSway * 2)) * 0.004;
    if (rideCam === 0) {
      rideCamPos.set(-2.7, 1.6, 4.4);
      rideCamTarget.set(0, 0.62, -0.6);
    } else {
      rideCamPos.set(3.8, 1.35, 1.4);
      rideCamTarget.set(0, 0.7, 0);
    }
    const follow = reducedMotion ? 1 : 1 - Math.exp(-step * 4);
    camera.position.lerp(rideCamPos, follow);
    controls.target.lerp(rideCamTarget, follow);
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
      grade: Math.round(Math.sin(rideT * 0.05) * 2),
      camera: rideCam,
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
  buildCockpit(currentState.frameId);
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

  return { mount, update, setViewMode, focus, setAutoRotate, resize, snapshot, getCanvas, dispose, setRideMode, rideTick, setRideWeather, setRideCamera };
}
