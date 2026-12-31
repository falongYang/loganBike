// ported from ../../src/types.ts — 契约、数据与口径逐字保持不变（uni-app H5 适配仅调整 import 位置，未改动任何逻辑）
export type AppView = 'workshop' | 'paint' | 'fitting' | 'hud';
export type Axle = 'front' | 'rear';
export type FocusPart = 'frame' | 'frontWheel' | 'rearWheel' | 'drivetrain' | 'cockpit';
export type ViewMode = 'full' | 'detail' | 'exploded';
export type PaintZone = 'primary' | 'secondary' | 'accent' | 'logo';
export type PaintMaterial = 'solid' | 'crackle' | 'chameleon';
export type PaintFinish = 'gloss' | 'pearl' | 'metallic' | 'matte';
export type SplitMode = 'single' | 'dual' | 'triple';
export type AttributeKey = 'aero' | 'lightweight' | 'stiffness' | 'handling' | 'comfort';

export interface Attributes {
  aero: number;
  lightweight: number;
  stiffness: number;
  handling: number;
  comfort: number;
}

export interface FrameModel {
  id: string;
  brand: string;
  name: string;
  position: string;
  geometry: FrameGeometry;
  weight: number;
  price: number;
  attributes: Attributes;
}

export interface FrameGeometry {
  stack: number;
  reach: number;
  headAngle: number;
  seatAngle: number;
  wheelbase: number;
}

export interface WheelSet {
  id: string;
  brand: string;
  model: string;
  depth: number;
  feature: string;
  crosswind: '低' | '中' | '高';
  weight: number;
  price: number;
  attributes: Attributes;
}

export interface GroupSet {
  id: string;
  name: string;
  crank: string;
  cassette: string;
  style: string;
  detail: string;
  weight: number;
  price: number;
  attributes: Attributes;
}

export interface PaintConfig {
  primary: string;
  secondary: string;
  accent: string;
  logo: string;
  activeZone: PaintZone;
  material: PaintMaterial;
  finish: PaintFinish;
  splitMode: SplitMode;
  gradient: number;
  split1: number;
  split2: number;
  angle1: number;
  angle2: number;
}

export interface BuildState {
  frameId: string;
  frontWheelId: string;
  rearWheelId: string;
  groupsetId: string;
  paint: PaintConfig;
}

export interface BuildSummary {
  frame: FrameModel;
  frontWheel: WheelSet;
  rearWheel: WheelSet;
  groupset: GroupSet;
  weight: number;
  price: number;
  attributes: Attributes;
  compareAttributes: Attributes;
}

export interface SavedBuild {
  id: string;
  name: string;
  savedAt: number;
  state: BuildState;
}

export interface BikeStore {
  getState(): BuildState;
  getSummary(): BuildSummary;
  getSavedBuilds(): SavedBuild[];
  subscribe(listener: (state: BuildState) => void): () => void;
  setFrame(id: string): void;
  setWheel(axle: Axle, id: string): void;
  setGroupSet(id: string): void;
  setPaint(patch: Partial<PaintConfig>): void;
  swapPrimarySecondary(): void;
  saveBuild(name?: string): SavedBuild;
  loadBuild(id: string): boolean;
  deleteBuild(id: string): void;
  resetBuild(): void;
  resetPaint(): void;
}

export interface RideInput {
  throttle: boolean;
  brake: boolean;
  sway: boolean;
}

export type RideWeather = 'sunny' | 'dusk' | 'rain';

export interface RideTelemetry {
  speed: number;
  cadence: number;
  power: number;
  time: number;
  dist: number;
  energy: number;
  hr: number;
  gap: number;
  state: string;
  rank: number;
  riders: number;
  grade: number;
  camera: number;
  drafting: boolean;
}

export interface BikeController {
  mount(container: HTMLElement): void;
  update(state: BuildState): void;
  setViewMode(mode: ViewMode): void;
  focus(part: FocusPart): void;
  setAutoRotate(enabled: boolean): void;
  resize(): void;
  snapshot(): string;
  dispose(): void;
  getCanvas?(): HTMLCanvasElement;
  setRideMode(on: boolean): void;
  rideTick(dt: number, input: RideInput): RideTelemetry;
  setRideWeather?(weather: RideWeather): void;
  setRideCamera?(i: number): void;
}

export type BikeControllerFactory = () => BikeController;
