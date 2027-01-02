// ported from ../../src/types.ts — 契约、数据与口径逐字保持不变（uni-app H5 适配仅调整 import 位置，未改动任何逻辑）
export type AppView = 'workshop' | 'paint' | 'fitting' | 'hud' | 'avatar';
export type Axle = 'front' | 'rear';
export type FocusPart = 'frame' | 'frontWheel' | 'rearWheel' | 'drivetrain' | 'cockpit';

/** 摄影棚人物展示机位（需求7 §2.5，AC-V.1/V.2）。独立联合：FocusPart 保持封闭（catalog 的 Record<FocusPart,string> 依赖）。 */
export type RiderFocusPart = 'riderFull' | 'riderFace' | 'riderLeg' | 'riderOnBike';

/** 摄影棚聚焦全集 = 车体五组 + 人物四机位。 */
export type StudioFocusPart = FocusPart | RiderFocusPart;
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
  /** F-NEW-011 座舱配件（可选；缺省/undefined = 未装，旧分享 token 无字段即未装）。不参与属性公式。 */
  handlebarId?: HandlebarId;
  computerId?: ComputerId;
  mountId?: MountId;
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

/** F-NEW-005 角色系统：四个骑行角色标识 */
export type RoleId = 'sprinter' | 'climber' | 'timetrial' | 'endurance';

export interface SavedBuild {
  id: string;
  name: string;
  savedAt: number;
  state: BuildState;
  /** F-NEW-005 保存方案时的角色与契合度评分快照；旧记录缺省，读取时按未选角色显示「—」 */
  roleId?: RoleId;
  roleScore?: number;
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
  /** F-NEW-011 座舱配件试装：kind 指定类别，id 为 null 表示「未装」；不在目录内的 id 忽略。 */
  setAccessory(kind: CockpitAccessoryKind, id: string | null): void;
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
  /** 视角模式索引：0=跟随 follow、1=前方 front、2=第一人称 firstPerson（需求7 语义扩展）。 */
  camera: number;
  drafting: boolean;
}

export interface BikeController {
  mount(container: HTMLElement): void;
  update(state: BuildState): void;
  setViewMode(mode: ViewMode): void;
  focus(part: FocusPart): void;
  /** 摄影棚人物展示机位（含 riderFull 等四预设，只增不改的扩展入口）。 */
  focusStudio?(part: StudioFocusPart): void;
  setAutoRotate(enabled: boolean): void;
  resize(): void;
  snapshot(): string;
  dispose(): void;
  getCanvas?(): HTMLCanvasElement;
  setRideMode(on: boolean): void;
  rideTick(dt: number, input: RideInput): RideTelemetry;
  setRideWeather?(weather: RideWeather): void;
  setRideCamera?(i: number): void;
  setRideCameraMode?(mode: RideCameraMode): void;
  setRiderAvatar?(config: AvatarConfig): void;
  getRiderAnchor?(name: RiderAnchorName): RiderAnchor | null;
  setRiderPrefs?(prefs: RiderViewPrefs): void;
}

export type BikeControllerFactory = () => BikeController;

/* ===== 角色形象系统 P0 追加类型（只增不改） ===== */

export type FaceShape = 'oval' | 'round' | 'square' | 'heart' | 'long' | 'diamond';

export type HairStyle =
  | 'buzz'
  | 'short'
  | 'quiff'
  | 'ponytail'
  | 'bun'
  | 'bob'
  | 'curly'
  | 'helmet-hidden';

export type HelmetStyle = 'none' | 'aero' | 'road' | 'mtb' | 'classic';
export type JerseyStyle = 'club' | 'race' | 'thermal';
export type GloveStyle = 'none' | 'short' | 'full';
export type ShoeStyle = 'road' | 'mtb' | 'casual';

export interface BodyParams {
  heightCm: number;
  weightIndex: number;
  bodyShape: { slim: number; athletic: number; sturdy: number };
  armRatio: number;
  legRatio: number;
}

export interface HeadParams {
  faceShape: FaceShape;
  hairStyle: HairStyle;
  hairColor: string;
  skinTone: string;
  brow: { thickness: number; angle: number; height: number };
  eyes: { size: number; spacing: number; lidFold: number };
  nose: { width: number; length: number };
  mouth: { width: number; curve: number };
}

export interface JerseyParams {
  style: JerseyStyle;
  usePaintLink: boolean;
  primaryOverride?: string;
  secondaryOverride?: string;
  accentOverride?: string;
}

export interface GearParams {
  helmet: HelmetStyle;
  jersey: JerseyParams;
  gloves: GloveStyle;
  shoes: ShoeStyle;
}

export interface AvatarConfig {
  version: 1;
  name: string;
  body: BodyParams;
  head: HeadParams;
  gear: GearParams;
}

export interface AvatarRecord extends AvatarConfig {
  id: string;
  createdAt: number;
  updatedAt: number;
  isDefault: boolean;
}

export type RiderAnchorName = 'head';

/** 骑手锚点：THREE.Object3D 结构兼容（getWorldPosition 写入 {x,y,z}）。 */
export interface RiderAnchor {
  getWorldPosition(target: { x: number; y: number; z: number }): void;
  readonly uuid: string;
}

/* ===== 骑行视角系统追加类型（需求7，只增不改） ===== */

/** 骑行相机模式：跟随（默认）/ 前方 / 第一人称。 */
export type RideCameraMode = 'follow' | 'front' | 'firstPerson';

/** 第一人称握把姿态：auto = 速度 >38km/h 自动切 drops。 */
export type RidePosture = 'auto' | 'hoods' | 'drops';

/** 第一人称握把侧（镜像视点横向偏移）。 */
export type RiderHandedness = 'left' | 'right';

/** 骑手视点偏好（作用于骑行相机与第一人称姿态）。 */
export interface RiderViewPrefs {
  handedness: RiderHandedness;
  posture: RidePosture;
  defaultCamera: RideCameraMode;
}

/**
 * 骑手档案（视点偏好持久化单元，外观由 AvatarConfig 承担）。
 * 存储 localStorage 键 logan-cycling-riders-v1，上限 8 条。
 */
export interface RiderProfile {
  id: string; // `rider-` 前缀，创建后不变
  name: string; // 显示名，≤16 字
  handedness: RiderHandedness;
  posture: RidePosture;
  cameraDefault: RideCameraMode;
  isDefault: boolean; // 全局唯一，设为默认时清其他
  createdAt: number; // epoch ms
  updatedAt: number; // epoch ms
}

// ───────────── F-NEW-011 座舱配件（车把 / 码表 / 码表架）─────────────
// 以下规格为工程示意参数（非现实品牌真值），仅用于试装与 3D 展示；
// 不参与 store 的属性/重量/价格公式，也不改变 SavedBuild 的形状。

/** 座舱配件类别。 */
export type CockpitAccessoryKind = 'handlebar' | 'computer' | 'mount';

/** 车把款式 id：紧凑弯把 / 气动弯把。 */
export type HandlebarId = string;
/** 码表款式 id：基础码表 / GPS 专业码表。 */
export type ComputerId = string;
/** 码表架款式 id：前置延伸架 / 把立直装架。 */
export type MountId = string;

/** 车把形态：compact = 紧凑弯把，aero = 气动扁上把弯把。 */
export type HandlebarShape = 'compact' | 'aero';

/** 车把规格（工程示意）。 */
export interface HandlebarModel {
  id: HandlebarId;
  name: string;
  /** 形态，决定 3D 上把截面与弯把曲线。 */
  shape: HandlebarShape;
  /** 上把宽度（mm）。 */
  width: number;
  /** 前伸量 reach（mm）。 */
  reach: number;
  /** 落差 drop（mm）。 */
  drop: number;
  /** 材质标签（示意）。 */
  material: string;
  /** 示意重量（g）。 */
  weight: number;
  /** 示意价格（元）。 */
  price: number;
  note: string;
}

/** 码表显示屏类型。 */
export type ComputerScreen = 'mono' | 'color' | 'gps-color';

/** 码表规格（工程示意）。 */
export interface ComputerModel {
  id: ComputerId;
  name: string;
  /** 屏幕类型标签。 */
  screen: ComputerScreen;
  /** 屏幕尺寸（英寸，示意）。 */
  screenSize: number;
  /** 卫星定位标签。 */
  gnss: string;
  /** 标称续航（小时，示意）。 */
  batteryHours: number;
  /** 示意重量（g）。 */
  weight: number;
  /** 示意价格（元）。 */
  price: number;
  note: string;
}

/** 码表架安装形态：out-front = 前置延伸，stem-mount = 把立直装。 */
export type MountStyle = 'out-front' | 'stem-mount';

/** 码表架规格（工程示意）。 */
export interface MountModel {
  id: MountId;
  name: string;
  style: MountStyle;
  /** 适配把立直径（mm，示意）。 */
  clampDiameter: number;
  /** 延伸长度（mm；直装架为机身长度）。 */
  length: number;
  material: string;
  /** 示意重量（g）。 */
  weight: number;
  /** 示意价格（元）。 */
  price: number;
  note: string;
}
