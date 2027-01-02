// ported from ../../src/catalog.ts — 契约、数据与口径逐字保持不变（uni-app H5 适配仅调整 import 位置，未改动任何逻辑）
// 单一事实源目录数据；uni-app 移植副本 apps/uniapp/src/lib/catalog.ts 与本文件除首行外逐字一致。
import type {
  AttributeKey,
  Attributes,
  Axle,
  BuildState,
  CockpitAccessoryKind,
  ComputerModel,
  ComputerScreen,
  FocusPart,
  FrameModel,
  GroupSet,
  HandlebarModel,
  HandlebarShape,
  MountModel,
  MountStyle,
  PaintConfig,
  PaintFinish,
  PaintMaterial,
  PaintZone,
  SplitMode,
  ViewMode,
  WheelSet
} from './types';

export const FRAMES: FrameModel[] = [
  {
    id: 'logan-tarmac-sl8',
    brand: 'LOGAN',
    name: 'TARMAC SL8',
    position: '全能竞赛',
    geometry: { stack: 570, reach: 396, headAngle: 73.3, seatAngle: 74.2, wheelbase: 991 },
    weight: 0.685,
    price: 36990,
    attributes: { aero: 86, lightweight: 88, stiffness: 90, handling: 90, comfort: 84 }
  },
  {
    id: 'logan-aethos',
    brand: 'LOGAN',
    name: 'AETHOS',
    position: '轻量爬坡',
    geometry: { stack: 565, reach: 398, headAngle: 73.5, seatAngle: 74.3, wheelbase: 1008 },
    weight: 0.585,
    price: 35990,
    attributes: { aero: 74, lightweight: 96, stiffness: 82, handling: 90, comfort: 90 }
  },
  {
    id: 'logan-venge',
    brand: 'LOGAN',
    name: 'VENGE',
    position: '气动竞速',
    geometry: { stack: 554, reach: 395, headAngle: 73.5, seatAngle: 73.25, wheelbase: 1003 },
    weight: 0.89,
    price: 32990,
    attributes: { aero: 96, lightweight: 74, stiffness: 92, handling: 80, comfort: 56 }
  },
  {
    id: 'logan-roubaix',
    brand: 'LOGAN',
    name: 'ROUBAIX',
    position: '长途耐力',
    geometry: { stack: 601, reach: 388, headAngle: 73.0, seatAngle: 74.5, wheelbase: 1020 },
    weight: 0.825,
    price: 28990,
    attributes: { aero: 72, lightweight: 78, stiffness: 78, handling: 86, comfort: 98 }
  },
  {
    id: 'logan-allez-sprint',
    brand: 'LOGAN',
    name: 'ALLEZ SPRINT',
    position: '铝合金绕圈赛',
    geometry: { stack: 564, reach: 404, headAngle: 73.6, seatAngle: 74.5, wheelbase: 1005 },
    weight: 1.18,
    price: 12990,
    attributes: { aero: 76, lightweight: 66, stiffness: 86, handling: 90, comfort: 76 }
  },
  {
    id: 'logan-tarmac-sl7',
    brand: 'LOGAN',
    name: 'TARMAC SL7',
    position: '经典全能',
    geometry: { stack: 555, reach: 395, headAngle: 73.3, seatAngle: 74.0, wheelbase: 1008 },
    weight: 0.79,
    price: 24990,
    attributes: { aero: 82, lightweight: 82, stiffness: 86, handling: 88, comfort: 82 }
  }
];

// 前后轮可独立选择，轮组重量与价格均按单轮计。
export const WHEELSETS: WheelSet[] = [
  {
    id: 'roval-rapide-clx-ii',
    brand: 'ROVAL',
    model: 'RAPIDE CLX II',
    depth: 51,
    feature: '前 51 / 后 60 mm · 有钩真空',
    crosswind: '中',
    weight: 0.76,
    price: 9495,
    attributes: { aero: 88, lightweight: 82, stiffness: 86, handling: 84, comfort: 82 }
  },
  {
    id: 'roval-alpinist-clx-ii',
    brand: 'ROVAL',
    model: 'ALPINIST CLX II',
    depth: 33,
    feature: '轻量爬坡 · 有钩真空',
    crosswind: '低',
    weight: 0.633,
    price: 9495,
    attributes: { aero: 74, lightweight: 95, stiffness: 82, handling: 90, comfort: 88 }
  },
  {
    id: 'roval-rapide-c38',
    brand: 'ROVAL',
    model: 'RAPIDE C38',
    depth: 38,
    feature: '综合训练 · 准真空碳圈',
    crosswind: '低',
    weight: 0.795,
    price: 4495,
    attributes: { aero: 82, lightweight: 78, stiffness: 82, handling: 84, comfort: 86 }
  },
  {
    id: 'zipp-454-nsw',
    brand: 'ZIPP',
    model: '454 NSW',
    depth: 53,
    feature: '53 / 58 mm Sawtooth 波浪圈 · 无钩真空',
    crosswind: '中',
    weight: 0.7,
    price: 16495,
    attributes: { aero: 96, lightweight: 88, stiffness: 91, handling: 82, comfort: 76 }
  },
  {
    id: 'zipp-404-firecrest',
    brand: 'ZIPP',
    model: '404 FIRECREST',
    depth: 58,
    feature: '综合气动 · 无钩真空',
    crosswind: '高',
    weight: 0.7795,
    price: 7995,
    attributes: { aero: 91, lightweight: 82, stiffness: 87, handling: 82, comfort: 80 }
  },
  {
    id: 'zipp-303-firecrest',
    brand: 'ZIPP',
    model: '303 FIRECREST',
    depth: 40,
    feature: '起伏路况 · 宽圈低压真空',
    crosswind: '中',
    weight: 0.676,
    price: 6995,
    attributes: { aero: 80, lightweight: 86, stiffness: 82, handling: 90, comfort: 90 }
  },
  {
    id: 'zipp-353-nsw',
    brand: 'ZIPP',
    model: '353 NSW',
    depth: 45,
    feature: '波浪圈轻量版 · 无钩真空',
    crosswind: '中',
    weight: 0.654,
    price: 14995,
    attributes: { aero: 84, lightweight: 94, stiffness: 87, handling: 91, comfort: 89 }
  },
  {
    id: 'zipp-303-s',
    brand: 'ZIPP',
    model: '303 S',
    depth: 40,
    feature: '耐力综合 · 宽圈内胎兼容',
    crosswind: '中',
    weight: 0.765,
    price: 4495,
    attributes: { aero: 78, lightweight: 76, stiffness: 78, handling: 87, comfort: 91 }
  },
  {
    id: 'bora-ultra-wto-45',
    brand: 'CAMPAGNOLO',
    model: 'BORA ULTRA WTO 45',
    depth: 45,
    feature: '全能竞赛 · CULT 陶瓷轴承',
    crosswind: '中',
    weight: 0.663,
    price: 13495,
    attributes: { aero: 86, lightweight: 89, stiffness: 94, handling: 89, comfort: 84 }
  },
  {
    id: 'bora-ultra-wto-60',
    brand: 'CAMPAGNOLO',
    model: 'BORA ULTRA WTO 60',
    depth: 60,
    feature: '高速气动 · CULT 陶瓷轴承',
    crosswind: '高',
    weight: 0.698,
    price: 13995,
    attributes: { aero: 94, lightweight: 84, stiffness: 95, handling: 82, comfort: 78 }
  },
  {
    id: 'bora-wto-45',
    brand: 'CAMPAGNOLO',
    model: 'BORA WTO 45',
    depth: 45,
    feature: '综合竞技 · USB 陶瓷轴承',
    crosswind: '中',
    weight: 0.698,
    price: 8995,
    attributes: { aero: 84, lightweight: 82, stiffness: 90, handling: 87, comfort: 85 }
  },
  {
    id: 'enve-ses-4-7',
    brand: 'ENVE',
    model: 'SES 4.7',
    depth: 49,
    feature: '前 49 / 后 56 mm · SES 宽圈',
    crosswind: '中',
    weight: 0.72,
    price: 13495,
    attributes: { aero: 94, lightweight: 85, stiffness: 92, handling: 85, comfort: 81 }
  },
  {
    id: 'enve-ses-3-4',
    brand: 'ENVE',
    model: 'SES 3.4',
    depth: 38,
    feature: '前 38 / 后 42 mm · 爬坡综合',
    crosswind: '低',
    weight: 0.69,
    price: 12495,
    attributes: { aero: 80, lightweight: 89, stiffness: 86, handling: 92, comfort: 90 }
  },
  {
    id: 'enve-ses-6-7',
    brand: 'ENVE',
    model: 'SES 6.7',
    depth: 60,
    feature: '前 60 / 后 67 mm · 平路高速',
    crosswind: '高',
    weight: 0.7285,
    price: 13995,
    attributes: { aero: 97, lightweight: 78, stiffness: 94, handling: 78, comfort: 52 }
  },
  {
    id: 'cadex-50-ultra',
    brand: 'CADEX',
    model: '50 ULTRA',
    depth: 50,
    feature: '综合气动 · 碳辐条',
    crosswind: '中',
    weight: 0.675,
    price: 8995,
    attributes: { aero: 90, lightweight: 87, stiffness: 93, handling: 86, comfort: 82 }
  },
  {
    id: 'cadex-65',
    brand: 'CADEX',
    model: '65',
    depth: 65,
    feature: '平路冲刺 · 高刚性碳辐条',
    crosswind: '高',
    weight: 0.751,
    price: 9495,
    attributes: { aero: 95, lightweight: 80, stiffness: 94, handling: 80, comfort: 76 }
  },
  {
    id: 'dt-swiss-arc-1100-50',
    brand: 'DT SWISS',
    model: 'ARC 1100 DICUT 50',
    depth: 50,
    feature: '空气动力综合 · 180 花鼓',
    crosswind: '中',
    weight: 0.736,
    price: 10495,
    attributes: { aero: 89, lightweight: 83, stiffness: 89, handling: 87, comfort: 85 }
  },
  {
    id: 'dt-swiss-erc-1100-35',
    brand: 'DT SWISS',
    model: 'ERC 1100 DICUT 35',
    depth: 35,
    feature: '长途耐力 · 宽圈舒适调校',
    crosswind: '低',
    weight: 0.695,
    price: 9995,
    attributes: { aero: 76, lightweight: 86, stiffness: 82, handling: 92, comfort: 94 }
  },
  {
    id: 'fulcrum-speed-40-db',
    brand: 'FULCRUM',
    model: 'SPEED 40 DB',
    depth: 40,
    feature: '爬坡冲刺兼顾 · USB 陶瓷轴承',
    crosswind: '中',
    weight: 0.735,
    price: 8495,
    attributes: { aero: 82, lightweight: 84, stiffness: 90, handling: 89, comfort: 88 }
  }
];

export const GROUPSETS: GroupSet[] = [
  {
    id: '105-di2',
    name: '105 Di2',
    crank: '50/34T',
    cassette: '11-34T',
    style: '均衡实用',
    detail: 'Shimano R7150 · 2×12 速电子变速 · 油压碟刹',
    weight: 2.992,
    price: 10800,
    attributes: { aero: 72, lightweight: 76, stiffness: 84, handling: 84, comfort: 72 }
  },
  {
    id: 'ultegra-di2',
    name: 'ULTEGRA Di2',
    crank: '52/36T',
    cassette: '11-30T',
    style: '进阶竞赛',
    detail: 'Shimano R8150 · 2×12 速电子变速 · 油压碟刹',
    weight: 2.716,
    price: 17800,
    attributes: { aero: 78, lightweight: 84, stiffness: 89, handling: 89, comfort: 80 }
  },
  {
    id: 'dura-ace-di2',
    name: 'DURA-ACE Di2',
    crank: '54/40T',
    cassette: '11-34T',
    style: '旗舰竞赛',
    detail: 'Shimano R9250 · 2×12 速电子变速 · 油压碟刹',
    weight: 2.438,
    price: 27800,
    attributes: { aero: 84, lightweight: 90, stiffness: 92, handling: 90, comfort: 86 }
  },
  {
    id: 'sram-red-axs',
    name: 'SRAM RED AXS',
    crank: '48/35T',
    cassette: '10-28T',
    style: '无线旗舰',
    detail: '2×12 速无线电子变速 · 功率计 · 油压碟刹',
    weight: 2.496,
    price: 29800,
    attributes: { aero: 89, lightweight: 92, stiffness: 96, handling: 95, comfort: 82 }
  }
];

export interface PaintColor {
  id: string;
  name: string;
  hex: string;
}

export const PAINT_COLORS: PaintColor[] = [
  { id: 'obsidian', name: '曜石黑', hex: '#111317' },
  { id: 'chalk', name: '粉笔白', hex: '#F2F0E9' },
  { id: 'logan-red', name: 'LOGAN 红', hex: '#C8102E' },
  { id: 'racing-red', name: '竞速红', hex: '#E32636' },
  { id: 'burnt-orange', name: '赭石橙', hex: '#C85A32' },
  { id: 'sunset-orange', name: '落日橙', hex: '#F47C48' },
  { id: 'champagne-gold', name: '香槟金', hex: '#C8A96A' },
  { id: 'sand', name: '沙丘米', hex: '#B8A58A' },
  { id: 'sulfur-yellow', name: '硫磺黄', hex: '#E6C229' },
  { id: 'forest', name: '深林绿', hex: '#1F4A3D' },
  { id: 'british-green', name: '英伦绿', hex: '#0D5C4D' },
  { id: 'sage', name: '鼠尾草绿', hex: '#8A9B84' },
  { id: 'teal', name: '深青蓝', hex: '#147D84' },
  { id: 'navy', name: '海军蓝', hex: '#142C4C' },
  { id: 'cobalt', name: '钴蓝', hex: '#2457C5' },
  { id: 'sky', name: '天际蓝', hex: '#76A9D6' },
  { id: 'ice', name: '冰川蓝', hex: '#B9DCE5' },
  { id: 'purple', name: '暮光紫', hex: '#654A7A' },
  { id: 'lavender', name: '薰衣草紫', hex: '#A99BBE' },
  { id: 'magenta', name: '品红', hex: '#A43C70' },
  { id: 'rose', name: '玫瑰粉', hex: '#D78C9E' },
  { id: 'bronze', name: '古铜', hex: '#8A6248' },
  { id: 'silver', name: '液态银', hex: '#B7BCC2' },
  { id: 'gunmetal', name: '枪灰', hex: '#515760' }
];

export const DEFAULT_PAINT: PaintConfig = {
  primary: '#E9E7E2',
  secondary: '#C8A96A',
  accent: '#C8102E',
  logo: '#141414',
  activeZone: 'primary',
  material: 'solid',
  finish: 'gloss',
  splitMode: 'dual',
  gradient: 50,
  split1: 33,
  split2: 66,
  angle1: 0,
  angle2: 180
};

export interface PaintPreset {
  id: string;
  name: string;
  paint: PaintConfig;
}

export const PAINT_PRESETS: PaintPreset[] = [
  {
    id: 'preset-heritage-cream',
    name: '奶油复古',
    paint: { ...DEFAULT_PAINT }
  },
  {
    id: 'preset-rosso-corse',
    name: '竞速红',
    paint: { ...DEFAULT_PAINT, primary: '#C8102E', secondary: '#141414', accent: '#E9E7E2', logo: '#FFFFFF', splitMode: 'single', finish: 'metallic' }
  },
  {
    id: 'preset-midnight-aero',
    name: '午夜气动',
    paint: { ...DEFAULT_PAINT, primary: '#101418', secondary: '#2E4A62', accent: '#7FD4FF', logo: '#7FD4FF', splitMode: 'single', finish: 'pearl' }
  },
  {
    id: 'preset-chameleon-flake',
    name: '变色龙',
    paint: { ...DEFAULT_PAINT, primary: '#1F3D2B', secondary: '#7A4FA3', accent: '#C8A96A', logo: '#E9E7E2', material: 'chameleon', finish: 'pearl', splitMode: 'triple', gradient: 65, split1: 28, split2: 64 }
  },
  {
    id: 'preset-classic-gold',
    name: '香槟金',
    paint: { ...DEFAULT_PAINT, primary: '#C8A96A', secondary: '#141414', accent: '#C8102E', logo: '#E9E7E2', finish: 'metallic', splitMode: 'dual', split1: 45 }
  },
  {
    id: 'preset-stage-race',
    name: '车队版',
    paint: { ...DEFAULT_PAINT, primary: '#F4C50A', secondary: '#141414', accent: '#C8102E', logo: '#141414', finish: 'gloss', splitMode: 'dual', split1: 55, angle1: 8 }
  }
];

export const DEFAULT_BUILD: BuildState = {
  frameId: 'logan-tarmac-sl8',
  frontWheelId: 'roval-rapide-clx-ii',
  rearWheelId: 'roval-rapide-clx-ii',
  groupsetId: 'dura-ace-di2',
  paint: { ...DEFAULT_PAINT }
};

export const ATTRIBUTE_LABELS: Record<AttributeKey, string> = {
  aero: '空气动力',
  lightweight: '轻量化',
  stiffness: '刚性',
  handling: '操控',
  comfort: '舒适性'
};

export const AXLE_LABELS: Record<Axle, string> = {
  front: '前轮',
  rear: '后轮'
};

export const PAINT_ZONE_LABELS: Record<PaintZone, string> = {
  primary: '主色',
  secondary: '副色',
  accent: '点缀色',
  logo: 'LOGO 色'
};

export const PAINT_MATERIAL_LABELS: Record<PaintMaterial, string> = {
  solid: '纯色',
  crackle: '冰裂纹',
  chameleon: '变色龙'
};

export const PAINT_FINISH_LABELS: Record<PaintFinish, string> = {
  gloss: '亮光',
  pearl: '珠光',
  metallic: '金属',
  matte: '哑光'
};

export const SPLIT_MODE_LABELS: Record<SplitMode, string> = {
  single: '单色',
  dual: '双色',
  triple: '三色'
};

export const VIEW_MODE_LABELS: Record<ViewMode, string> = {
  full: '整车',
  detail: '细节',
  exploded: '爆炸图'
};

export const FOCUS_PART_LABELS: Record<FocusPart, string> = {
  frame: '车架',
  frontWheel: '前轮',
  rearWheel: '后轮',
  drivetrain: '传动套件',
  cockpit: '座舱'
};

export const ATTRIBUTE_KEYS: AttributeKey[] = ['aero', 'lightweight', 'stiffness', 'handling', 'comfort'];

export type { Attributes };

// ───────────── F-NEW-011 座舱配件（车把 / 码表 / 码表架）─────────────
// 工程示意数据：数值为合理量级的示意规格，不代表任何现实品牌型号的真值；
// 与 FRAMES/WHEELSETS/GROUPSETS 一样只作为试装展示与分享编码的来源，不参与属性公式。

export const HANDLEBARS: HandlebarModel[] = [
  {
    id: 'compact',
    name: '紧凑弯把',
    shape: 'compact',
    width: 400,
    reach: 75,
    drop: 125,
    material: '铝合金（示意）',
    weight: 275,
    price: 199,
    note: '工程示意：短前伸、短落差，偏舒适与通勤骑姿'
  },
  {
    id: 'aero',
    name: '气动弯把',
    shape: 'aero',
    width: 420,
    reach: 85,
    drop: 130,
    material: '碳纤维（示意）',
    weight: 205,
    price: 899,
    note: '工程示意：扁上把截面带导线槽，偏气动姿态'
  }
];

export const COMPUTERS: ComputerModel[] = [
  {
    id: 'basic',
    name: '码表基础款',
    screen: 'mono',
    screenSize: 2.4,
    gnss: 'GPS',
    batteryHours: 20,
    weight: 65,
    price: 299,
    note: '工程示意：单色屏，速度/里程/计时等基础数据'
  },
  {
    id: 'gps-pro',
    name: 'GPS 专业码表',
    screen: 'gps-color',
    screenSize: 3.2,
    gnss: 'GPS + 北斗 + GLONASS（示意）',
    batteryHours: 35,
    weight: 88,
    price: 1299,
    note: '工程示意：彩色屏，导航与训练数据'
  }
];

export const MOUNTS: MountModel[] = [
  {
    id: 'out-front',
    name: '前置延伸码表架',
    style: 'out-front',
    clampDiameter: 31.8,
    length: 95,
    material: '工程塑料（示意）',
    weight: 32,
    price: 69,
    note: '工程示意：码表前伸至把横前方，视线更平'
  },
  {
    id: 'stem-mount',
    name: '把立直装码表架',
    style: 'stem-mount',
    clampDiameter: 31.8,
    length: 60,
    material: '铝合金（示意）',
    weight: 28,
    price: 99,
    note: '工程示意：把立顶盖直装，机身更贴近把立'
  }
];

/** 座舱配件类别中文标签。 */
export const COCKPIT_ACCESSORY_LABELS: Record<CockpitAccessoryKind, string> = {
  handlebar: '车把',
  computer: '码表',
  mount: '码表架'
};

export const HANDLEBAR_SHAPE_LABELS: Record<HandlebarShape, string> = {
  compact: '紧凑弯把',
  aero: '气动弯把'
};

export const COMPUTER_SCREEN_LABELS: Record<ComputerScreen, string> = {
  mono: '单色屏',
  color: '彩色屏',
  'gps-color': '彩色导航屏'
};

export const MOUNT_STYLE_LABELS: Record<MountStyle, string> = {
  'out-front': '前置延伸',
  'stem-mount': '把立直装'
};

/** 按 id 查车把（未装 / 未知 id 返回 undefined）。 */
export function findHandlebar(id: string | null | undefined): HandlebarModel | undefined {
  if (!id) return undefined;
  return HANDLEBARS.find(item => item.id === id);
}

/** 按 id 查码表（未装 / 未知 id 返回 undefined）。 */
export function findComputer(id: string | null | undefined): ComputerModel | undefined {
  if (!id) return undefined;
  return COMPUTERS.find(item => item.id === id);
}

/** 按 id 查码表架（未装 / 未知 id 返回 undefined）。 */
export function findMount(id: string | null | undefined): MountModel | undefined {
  if (!id) return undefined;
  return MOUNTS.find(item => item.id === id);
}

/** 类别 → 目录成员校验（用于 store / share 容错）。 */
export function isKnownAccessoryId(kind: CockpitAccessoryKind, id: string | null | undefined): boolean {
  if (!id) return false;
  if (kind === 'handlebar') return HANDLEBARS.some(item => item.id === id);
  if (kind === 'computer') return COMPUTERS.some(item => item.id === id);
  return MOUNTS.some(item => item.id === id);
}
