import { buildShareHash, parseShareHash, SHARE_HASH_PREFIX } from './share';
import { FRAMES as frames, GROUPSETS as groupsets, PAINT_COLORS, PAINT_PRESETS, WHEELSETS as wheels } from './catalog';
import {
  AVATAR_LIMIT,
  AVATAR_NAME_MAX,
  createAvatarStore,
  encodeAvatarConfig,
  FACE_SHAPES,
  GLOVE_STYLES,
  HAIR_COLORS,
  HAIR_STYLES,
  HELMET_STYLES,
  JERSEY_STYLES,
  makeAvatarConfig,
  normalizeAvatarHex,
  SHOE_STYLES,
  SKIN_TONES,
} from './avatar';
import {
  estimateAvatarFromPhoto,
  sharpnessScore,
  validateFrameSharpness,
  validateImageDimensions,
  validatePhotoFile,
  validateVideoFile,
  VIDEO_MAX_SECONDS,
} from './photo-heuristics';
import type { AvatarEstimates, RasterPixels } from './photo-heuristics';
import {
  RIDER_CAMERA_MODES,
  RIDER_LIMIT,
  RIDER_NAME_MAX,
  createRiderStore,
} from './riders';
import type {
  AppView,
  AttributeKey,
  Attributes,
  AvatarConfig,
  AvatarRecord,
  Axle,
  BikeController,
  BikeStore,
  BuildState,
  FocusPart,
  StudioFocusPart,
  PaintConfig,
  PaintFinish,
  PaintMaterial,
  PaintZone,
  RideTelemetry,
  RideWeather,
  RideCameraMode,
  SplitMode,
  RiderProfile,
  HairStyle,
  HelmetStyle,
  WheelSet
} from './types';

type Weather = RideWeather;
import './styles.css';

const ATTRIBUTE_LABELS: Record<AttributeKey, string> = {
  aero: '气动',
  lightweight: '轻量',
  stiffness: '刚性',
  handling: '操控',
  comfort: '舒适'
};

const ZONE_LABELS: Record<PaintZone, string> = {
  primary: '主色',
  secondary: '中段',
  accent: '副色',
  logo: 'LOGO'
};

const COLORS = PAINT_COLORS;

const FOCUS_BUTTONS: Array<{ label: string; part: FocusPart; key: string }> = [
  { label: '牙盘', part: 'drivetrain', key: 'crank' },
  { label: '前拨', part: 'drivetrain', key: 'frontDerailleur' },
  { label: '飞轮', part: 'drivetrain', key: 'cassette' },
  { label: '后拨', part: 'drivetrain', key: 'rearDerailleur' },
  { label: '手变', part: 'cockpit', key: 'shifter' },
  { label: '拨片', part: 'cockpit', key: 'paddle' },
  { label: '前夹器', part: 'frontWheel', key: 'frontBrake' },
  { label: '后夹器', part: 'rearWheel', key: 'rearBrake' }
];

type PaintTab = 'design' | 'color' | 'logo';
type FitMode = 'all' | Axle;
type FitCategory = 'complete' | 'wheels' | 'groupset';

const WEATHER_ENV: Record<Weather, { icon: string; label: string; wind: number }> = {
  sunny: { icon: '☀', label: '晴日', wind: 2.1 },
  dusk: { icon: '🌇', label: '黄昏', wind: 1.4 },
  rain: { icon: '🌧', label: '雨夜', wind: 3.8 },
};

/** 骑行相机模式标签（需求7 HUD 视角指示）。 */
const RIDE_CAMERA_LABELS: Record<RideCameraMode, string> = {
  follow: '跟随',
  front: '前方',
  firstPerson: '第一人称',
};

const RIDER_ENUM_OPTIONS: Record<string, { values: readonly string[]; labels: Record<string, string> }> = {
  cameraDefault: {
    values: RIDER_CAMERA_MODES,
    labels: { follow: '跟随视角', front: '前方视角', firstPerson: '第一人称' },
  },
  handedness: {
    values: ['left', 'right'],
    labels: { left: '左手 · 左侧把', right: '右手 · 右侧把' },
  },
  posture: {
    values: ['auto', 'hoods', 'drops'],
    labels: { auto: '自动（>38 切下把）', hoods: '握上把', drops: '握下把' },
  },
};


const money = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });
const dateFormatter = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit'
});

function escapeHtml(value: string | number): string {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character] ?? character);
}

function cloneState(state: BuildState): BuildState {
  return { ...state, paint: { ...state.paint } };
}

function cloneAttributes(attributes: Attributes): Attributes {
  return { ...attributes };
}

function normalizeHex(value: string): string | null {
  const trimmed = value.trim();
  const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  return /^#[0-9a-fA-F]{6}$/.test(withHash) ? withHash.toUpperCase() : null;
}

function formatDelta(value: number): string {
  const rounded = Math.round(value);
  return rounded > 0 ? `+${rounded}` : String(rounded);
}

function parseTeeth(spec: string): number[] {
  const matches = spec.match(/\d+/g);
  return matches ? matches.map(Number).filter((n) => n > 0) : [];
}

export function mountApp(root: HTMLElement, store: BikeStore, bike: BikeController): void {
  let currentView: AppView = 'workshop';
  let currentState = cloneState(store.getState());
  let summary = store.getSummary();
  let paintTab: PaintTab = 'color';
  let fitMode: FitMode = 'front';
  let fitCategory: FitCategory = 'wheels';
  let weather: Weather = 'sunny';
  let autoRotate = false;
  let viewMode: 'full' | 'exploded' = 'full';
  let activeFocus = '';
  let gear = 1;
  let gearOpen = false;
  let toastTimer = 0;
  let fittingSnapshot: BuildState | null = null;
  let fittingAttributes: Attributes = cloneAttributes(summary.attributes);
  let fittingWeight = summary.weight;
  let fittingPrice = summary.price;
  let riding = false;
  let rideRaf = 0;
  let rideLast = 0;
  let rideCamIndex = 0;
  const rideKeys = { throttle: false, brake: false, sway: false };
  let rideRecorder: MediaRecorder | null = null;
  let rideRecordChunks: Blob[] = [];

  function startRideRecording(): void {
    if (rideRecorder) return;
    const canvas = bike.getCanvas?.();
    if (!canvas || typeof MediaRecorder === 'undefined') {
      showToast('当前浏览器不支持骑行录制', 'warning');
      return;
    }
    const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
      .find((type) => MediaRecorder.isTypeSupported(type));
    if (!mime) {
      showToast('当前浏览器不支持 WebM 录制', 'warning');
      return;
    }
    const stream = canvas.captureStream(30);
    rideRecordChunks = [];
    const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) rideRecordChunks.push(event.data);
    };
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      if (rideRecordChunks.length === 0) return;
      const blob = new Blob(rideRecordChunks, { type: mime.split(';')[0] });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `LOGAN-RIDE-${Date.now()}.webm`;
      root.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(link.href);
      showToast('骑行录像已导出为 WebM', 'success');
    };
    recorder.start(1000);
    rideRecorder = recorder;
    renderRideRecordToggle();
  }

  function stopRideRecording(): void {
    if (!rideRecorder) return;
    const recorder = rideRecorder;
    rideRecorder = null;
    recorder.stop();
    renderRideRecordToggle();
  }

  function renderRideRecordToggle(): void {
    const button = query<HTMLButtonElement>('[data-action="ride-record"]');
    const recording = Boolean(rideRecorder);
    button.textContent = recording ? '■ 结束录制' : '● 录制骑行';
    button.setAttribute('aria-pressed', String(recording));
    button.classList.toggle('is-recording', recording);
  }

  const frameButtons = frames.map((frame) => `
    <button type="button" class="frame-option" data-frame-id="${escapeHtml(frame.id)}" aria-pressed="false">
      <span class="option-brand">${escapeHtml(frame.brand)}</span>
      <strong>${escapeHtml(frame.name)}</strong>
      <span>${escapeHtml(frame.position)}</span>
      <small>STACK / REACH ${frame.geometry.stack} / ${frame.geometry.reach} mm</small>
    </button>`).join('');

  const groupsetButtons = groupsets.map((groupset) => `
    <button type="button" class="groupset-option" data-groupset-id="${escapeHtml(groupset.id)}" aria-pressed="false">
      <strong>${escapeHtml(groupset.name)}</strong>
      <span>${escapeHtml(groupset.crank)} · ${escapeHtml(groupset.cassette)}</span>
      <small>${escapeHtml(groupset.style)}</small>
    </button>`).join('');

  const wheelPicker = (axle: Axle) => `
    <div class="wheel-picker-wrap is-open" data-wheel-picker-wrap="${axle}">
      <button type="button" class="wheel-trigger" data-action="open-wheels" data-axle="${axle}" aria-expanded="true">
        <span>${axle === 'front' ? '前轮' : '后轮'}</span>
        <strong data-current-wheel="${axle}">选择轮组</strong>
        <span class="css-chevron" aria-hidden="true"></span>
      </button>
      <div class="wheel-popover" data-wheel-popover="${axle}" role="group" aria-label="选择${axle === 'front' ? '前' : '后'}轮">
        <div class="popover-head">
          <strong>${axle === 'front' ? '前轮库' : '后轮库'}</strong>
          <button type="button" class="text-button" data-action="close-wheels" data-axle="${axle}">关闭</button>
        </div>
        <div class="wheel-options">
          ${wheels.map((wheel) => `
            <button type="button" class="wheel-option" data-wheel-id="${escapeHtml(wheel.id)}" data-axle="${axle}" aria-pressed="false">
              <span class="wheel-mini" aria-hidden="true"></span>
              <span><strong>${escapeHtml(wheel.brand)} ${escapeHtml(wheel.model)}</strong>
              <small>${escapeHtml(wheel.depth)} mm · ${escapeHtml(wheel.feature)}</small></span>
            </button>`).join('')}
        </div>
      </div>
    </div>`;

  const attributesMarkup = (context: string) => (Object.keys(ATTRIBUTE_LABELS) as AttributeKey[]).map((key) => `
    <div class="attribute-row" data-attribute-row="${key}">
      <span>${ATTRIBUTE_LABELS[key]}</span>
      <span class="attribute-track" aria-hidden="true"><i data-${context}-bar="${key}"></i></span>
      <strong data-${context}-attribute="${key}">0</strong>
      ${context === 'fit' ? `<small data-fit-delta="${key}">0</small>` : ''}
    </div>`).join('');

  root.classList.add('logan-app');
  root.innerHTML = `
    <header class="app-header">
      <div class="app-brand" aria-label="LOGAN CYCLING CLUB">
        <span class="brand-slashes" aria-hidden="true"><i></i><i></i></span>
        <div><h1>LOGAN <span>CYCLING CLUB</span></h1><p>PRECISION ASSEMBLY SYSTEM / 01</p></div>
      </div>
      <nav class="view-nav" aria-label="工坊页面" role="tablist">
        <button type="button" role="tab" data-view="workshop" aria-selected="true"><span>01</span>装车工坊</button>
        <button type="button" role="tab" data-view="paint" aria-selected="false"><span>02</span>涂装工坊</button>
        <button type="button" role="tab" data-view="fitting" aria-selected="false"><span>03</span>赛道内改装</button>
        <button type="button" role="tab" data-view="hud" aria-selected="false"><span>04</span>骑行 HUD</button>
        <button type="button" role="tab" data-view="avatar" aria-selected="false"><span>05</span>角色管理</button>
      </nav>
    </header>

    <main class="app-main">
      <section class="app-page workshop-page" data-page="workshop" aria-label="装车工坊">
        <div class="workshop-layout instrument-frame">
          <div class="studio-stage workshop-stage">
            <div class="stage-heading">
              <span class="eyebrow">LOGAN / WORKSHOP</span>
              <h2 data-stage-frame-name>—</h2>
              <p><span data-stage-frame-brand>—</span><i></i><span data-stage-frame-position>—</span></p>
            </div>
            <div class="stage-index" aria-hidden="true">ASSEMBLY<br><strong>01</strong></div>
            <div class="bike-stage" data-bike-stage="workshop" aria-label="可交互三维整车预览"></div>
            <div class="stage-metrics">
              <div data-workshop-summary-slot>
                <div class="metric-pair" data-shared-summary>
                  <div data-metric-cell="weight"><span>整车重量</span><strong data-testid="weight">—</strong></div>
                  <div data-metric-cell="price"><span>参考售价</span><strong data-testid="price">—</strong></div>
                </div>
              </div>
              <div class="attribute-list workshop-attributes">${attributesMarkup('workshop')}</div>
            </div>
            <div class="stage-toolbar">
              <div class="current-part"><span data-current-part>${escapeHtml(summary.groupset.name)}</span><small>点击部件聚焦 · 拖动旋转</small></div>
              <div class="toolbar-buttons">
                <div class="segmented" aria-label="查看模式">
                  <button type="button" data-action="view-mode" data-mode="full" aria-pressed="true">整车</button>
                  <button type="button" data-action="view-mode" data-mode="exploded" aria-pressed="false">分解</button>
                </div>
                <button type="button" data-action="auto-rotate" aria-pressed="false">自动旋转</button>
                <button type="button" data-action="snapshot">摄影 PNG</button>
                <button type="button" data-action="share-link">分享链接</button>
                <div class="segmented" aria-label="人物机位">
                  <button type="button" data-action="rider-focus" data-focus-part="riderFull" aria-pressed="false">全身</button>
                  <button type="button" data-action="rider-focus" data-focus-part="riderFace" aria-pressed="false">面部</button>
                  <button type="button" data-action="rider-focus" data-focus-part="riderLeg" aria-pressed="false">腿部</button>
                  <button type="button" data-action="rider-focus" data-focus-part="riderOnBike" aria-pressed="false">人车</button>
                </div>
              </div>
            </div>
          </div>

          <aside class="config-panel" aria-label="整车配置">
            <div class="config-scroll">
              <div class="panel-title"><div><span class="eyebrow">BUILD SHEET</span><h2>配置单</h2></div><span class="live-indicator">实时联动</span></div>
              <section class="control-section">
                <div class="section-heading"><h3>车架</h3><span>${frames.length} 款</span></div>
                <div class="frame-grid">${frameButtons}</div>
                <div class="geo-compare">
                  <div class="section-heading"><h3>几何对比 <small>56 号标称近似值</small></h3></div>
                  <table class="geo-table" aria-label="车架几何对比">
                    <thead><tr><th>车架</th><th>Stack</th><th>Reach</th><th>头管角</th><th>座管角</th><th>轴距</th></tr></thead>
                    <tbody>
                      ${frames.map((frame) => `
                        <tr data-geo-row="${escapeHtml(frame.id)}">
                          <th>${escapeHtml(frame.name)}</th>
                          <td>${frame.geometry.stack}</td>
                          <td>${frame.geometry.reach}</td>
                          <td>${frame.geometry.headAngle.toFixed(1)}°</td>
                          <td>${frame.geometry.seatAngle.toFixed(1)}°</td>
                          <td>${frame.geometry.wheelbase}</td>
                        </tr>`).join('')}
                    </tbody>
                  </table>
                </div>
              </section>
              <section class="control-section">
                <div class="section-heading"><h3>电子套件</h3><span>${groupsets.length} 款</span></div>
                <div class="groupset-list">${groupsetButtons}</div>
              </section>
              <div class="gear-strip" id="gear-strip" data-gear-strip hidden>
                <div class="gear-strip-top">
                  <span class="eyebrow">GEAR LAB</span>
                  <div class="gear-shift">
                    <button type="button" class="gear-shift-btn" data-action="gear-prev" aria-label="降一档">降档</button>
                    <span class="gear-step" data-gear-step>01 / 12</span>
                    <button type="button" class="gear-shift-btn" data-action="gear-next" aria-label="升一档">升档</button>
                  </div>
                </div>
                <dl class="gear-strip-stats">
                  <div><dt>牙盘</dt><dd data-gear-ring>—</dd></div>
                  <div><dt>飞轮</dt><dd data-gear-cog>—</dd></div>
                  <div><dt>当前齿比</dt><dd data-gear-ratio>—</dd></div>
                </dl>
                <div class="gear-strip-bar" aria-hidden="true"><i data-gear-bar></i></div>
                <div class="gear-strip-range">
                  <span>最小传动比 <strong data-gear-min>—</strong></span>
                  <span>最大传动比 <strong data-gear-max>—</strong></span>
                </div>
              </div>
              <section class="control-section">
                <div class="section-heading"><h3>前后轮独立配置</h3><span>混搭</span></div>
                <div class="wheel-picker-grid">${wheelPicker('front')}${wheelPicker('rear')}</div>
              </section>
              <section class="control-section">
                <div class="section-heading"><h3>部件聚焦</h3><span>8 个视角</span></div>
                <div class="focus-grid">
                  ${FOCUS_BUTTONS.map((item) => `<button type="button" data-action="focus" data-focus-key="${item.key}" data-focus-part="${item.part}" aria-pressed="false">${item.label}</button>`).join('')}
                </div>
              </section>
              <button type="button" class="gear-demo" data-action="gear-demo" aria-expanded="false" aria-controls="gear-strip">
                <span>试转档位</span><strong data-gear-indicator>01 / 12</strong>
              </button>
            </div>
            <div class="config-footer">
              <label class="build-name-label"><span>方案名称</span><input type="text" data-build-name maxlength="40" placeholder="为这台整车命名" autocomplete="off"></label>
              <button type="button" class="primary-action" data-save-button data-action="save-build">确认装车 · 保存方案</button>
            </div>
          </aside>
        </div>
      </section>

      <section class="app-page paint-page" data-page="paint" aria-label="涂装工坊" data-active-paint-tab="color" hidden>
        <div class="paint-layout instrument-frame">
          <aside class="paint-panel">
            <div class="paint-scroll">
              <div class="panel-title"><div><span class="eyebrow">LOGAN / PAINT LAB</span><h2>涂装工坊</h2></div><span class="step-number">02</span></div>
              <div class="paint-tabs" role="tablist" aria-label="涂装工具">
                <button type="button" role="tab" data-paint-tab="design" aria-selected="false">分色设计</button>
                <button type="button" role="tab" data-paint-tab="color" aria-selected="true">颜色与漆面</button>
                <button type="button" role="tab" data-paint-tab="logo" aria-selected="false">车标 LOGO</button>
              </div>

              <section class="control-section">
                <div class="section-heading"><h3>涂装预设</h3><span>${PAINT_PRESETS.length} 套</span></div>
                <div class="preset-grid">
                  ${PAINT_PRESETS.map((preset) => `<button type="button" class="preset-chip" data-preset-id="${escapeHtml(preset.id)}" data-action="apply-preset" aria-pressed="false"><i style="--swatch:${preset.paint.primary}"></i>${escapeHtml(preset.name)}</button>`).join('')}
                </div>
              </section>

              <section class="control-section paint-zone-section">
                <div class="section-heading"><h3>配色区域</h3><button type="button" class="text-button" data-action="swap-colors">交换主副色</button></div>
                <div class="zone-grid">
                  ${(Object.keys(ZONE_LABELS) as PaintZone[]).map((zone) => `<button type="button" data-paint-zone="${zone}" aria-pressed="false"><i data-zone-swatch="${zone}"></i>${ZONE_LABELS[zone]}</button>`).join('')}
                </div>
              </section>

              <section class="control-section color-editor-section">
                <div class="section-heading"><h3><span data-active-zone-label>主色</span>色值</h3><span>即时预览</span></div>
                <div class="color-input-row">
                  <input type="text" class="hex-input" data-paint-hex maxlength="7" value="#000000" aria-label="当前分区 HEX 色值" spellcheck="false">
                  <label class="native-color-label"><span>取色</span><input type="color" data-paint-color-input value="#000000" aria-label="打开当前分区取色器"></label>
                </div>
                <div class="swatch-grid" aria-label="24 色预设">
                  ${COLORS.map((color) => `<button type="button" class="color-swatch" data-color="${color.hex}" style="--swatch:${color.hex}" aria-label="${escapeHtml(color.name)} ${color.hex}" aria-pressed="false"></button>`).join('')}
                </div>
              </section>

              <div data-paint-panel="design" class="paint-tool-panel" hidden>
                <section class="control-section">
                  <div class="section-heading"><h3>分拼方式</h3><span>渐变与硬边</span></div>
                  <div class="option-grid three-columns">
                    <button type="button" data-split="single" aria-pressed="false">单拼</button>
                    <button type="button" data-split="dual" aria-pressed="false">双拼</button>
                    <button type="button" data-split="triple" aria-pressed="false">三拼</button>
                  </div>
                </section>
                <section class="control-section range-section">
                  ${([
                    ['gradient', '渐变范围', '0', '100'],
                    ['split1', '分色位置 1', '5', '95'],
                    ['split2', '分色位置 2', '5', '95'],
                    ['angle1', '分界线角度 1', '0', '180'],
                    ['angle2', '分界线角度 2', '0', '180']
                  ] as const).map(([key, label, min, max]) => `
                    <label class="range-control" data-range-control="${key}">
                      <span>${label}<output data-range-output="${key}">0</output></span>
                      <input type="range" data-paint-range="${key}" min="${min}" max="${max}" step="1">
                    </label>`).join('')}
                </section>
              </div>

              <div data-paint-panel="color" class="paint-tool-panel">
                <section class="control-section">
                  <div class="section-heading"><h3>漆料</h3><span>表面工艺</span></div>
                  <div class="option-grid three-columns">
                    <button type="button" data-material="solid" aria-pressed="false">纯色漆</button>
                    <button type="button" data-material="crackle" aria-pressed="false">冰裂</button>
                    <button type="button" data-material="chameleon" aria-pressed="false">变色龙</button>
                  </div>
                </section>
                <section class="control-section">
                  <div class="section-heading"><h3>漆面质感</h3><span>四区同步</span></div>
                  <div class="option-grid four-columns">
                    <button type="button" data-finish="gloss" aria-pressed="false">亮光</button>
                    <button type="button" data-finish="pearl" aria-pressed="false">珠光</button>
                    <button type="button" data-finish="metallic" aria-pressed="false">金属</button>
                    <button type="button" data-finish="matte" aria-pressed="false">哑光</button>
                  </div>
                </section>
              </div>

              <div data-paint-panel="logo" class="paint-tool-panel logo-tool-panel" hidden>
                <section class="control-section">
                  <div class="section-heading"><h3>LOGO 独立着色</h3><span data-logo-color-chip></span></div>
                  <p>当前编辑车标分区。上方色卡、HEX 与取色器仅更新 LOGO，车架其他分区保持不变。</p>
                  <button type="button" class="secondary-action" data-action="edit-logo">返回漆面设置</button>
                </section>
              </div>
            </div>
            <div class="paint-actions">
              <button type="button" class="secondary-action" data-action="reset-paint">重置涂装</button>
              <label class="build-name-label compact"><span>方案名称</span><input type="text" data-build-name maxlength="40" placeholder="涂装方案名称" autocomplete="off"></label>
              <button type="button" class="primary-action" data-save-button>保存方案</button>
            </div>
          </aside>
          <div class="studio-stage paint-stage">
            <div class="stage-heading"><span class="eyebrow">CUSTOM SURFACE / LIVE</span><h2 data-paint-frame-name>—</h2><p>分区选色 · 定制漆面</p></div>
            <div class="stage-index" aria-hidden="true">PAINT<br><strong>02</strong></div>
            <div class="bike-stage" data-bike-stage="paint" aria-label="即时三维涂装预览"></div>
            <div class="paint-spec-card">
              <span>当前工艺</span><strong data-paint-spec>—</strong><small data-paint-colors>—</small>
            </div>
          </div>
        </div>
      </section>

      <section class="app-page fitting-page" data-page="fitting" aria-label="赛道内改装" hidden>
        <div class="fitting-shell instrument-frame">
          <div class="fitting-topbar">
            <div class="fit-brand"><span class="fit-monogram">L</span><div><strong>LOGAN</strong><span>CYCLING CLUB / PIT</span></div></div>
            <div class="fit-weather" aria-label="赛道天气">
              <span>场景</span>
              <button type="button" data-weather="sunny" aria-pressed="true">晴日</button>
              <button type="button" data-weather="dusk" aria-pressed="false">黄昏</button>
              <button type="button" data-weather="rain" aria-pressed="false">雨夜</button>
            </div>
            <div class="fit-modes segmented" aria-label="轮组安装方式">
              <button type="button" data-fit-mode="all" aria-pressed="false">整套</button>
              <button type="button" data-fit-mode="front" aria-pressed="true">换前轮</button>
              <button type="button" data-fit-mode="rear" aria-pressed="false">换后轮</button>
            </div>
          </div>
          <div class="fitting-main">
            <aside class="fit-compare">
              <span class="eyebrow">LIVE COMPARISON</span><h2>试装对比</h2>
              <div data-fitting-summary-slot></div>
              <div class="attribute-list fit-attributes">${attributesMarkup('fit')}</div>
              <div class="fit-delta-summary"><span>重量差值 <small data-fit-weight-delta>0</small></span><span>价格差值 <small data-fit-price-delta>0</small></span></div>
              <p>差值基于进入赛道改装时的整车快照。</p>
            </aside>
            <div class="studio-stage fitting-stage" data-weather-scene="sunny">
              <div class="bike-stage" data-bike-stage="fitting" aria-label="赛道试装三维预览"></div>
              <div class="scene-label"><span data-scene-label>晴日</span><small>3D WEATHER SYNC</small></div>
              <div class="fit-stage-caption"><span data-fit-selection-label>前轮试装</span><strong data-fit-selection-name>—</strong></div>
            </div>
            <aside class="fit-details">
              <span class="eyebrow">INSTALLED SPEC</span><h2>当前配置</h2>
              <dl>
                <div><dt>车架</dt><dd data-fit-frame>—</dd></div>
                <div><dt>套件</dt><dd data-fit-groupset>—</dd></div>
                <div><dt>前轮</dt><dd data-fit-front>—</dd></div>
                <div><dt>后轮</dt><dd data-fit-rear>—</dd></div>
                <div><dt>侧风稳定性</dt><dd data-fit-crosswind>—</dd></div>
              </dl>
              <p>所有配件仅在本地试装，不会发送任何数据。</p>
            </aside>
          </div>
          <div class="fitting-deck">
            <div class="fit-categories" aria-label="改装分类">
              <button type="button" data-fit-category="complete" aria-pressed="false">整车</button>
              <button type="button" data-fit-category="wheels" aria-pressed="true">轮组</button>
              <button type="button" data-fit-category="groupset" aria-pressed="false">套件</button>
              <button type="button" disabled title="后续开放">车把 <small>后续开放</small></button>
              <button type="button" disabled title="后续开放">码表 <small>后续开放</small></button>
              <button type="button" disabled title="后续开放">码表架 <small>后续开放</small></button>
            </div>
            <div class="fit-strip-row">
              <button type="button" class="strip-scroll" data-action="fit-scroll" data-direction="previous" aria-label="向前浏览配件">上一组</button>
              <div class="fit-strip" data-fit-strip tabindex="0" aria-label="可横向滑动的配件卡带"></div>
              <button type="button" class="strip-scroll" data-action="fit-scroll" data-direction="next" aria-label="向后浏览配件">下一组</button>
            </div>
            <div class="fit-actions">
              <span class="fit-entry-note"><kbd>Esc</kbd> 取消本次试装</span>
              <button type="button" class="text-button fit-return" data-action="return-workshop">返回装车</button>
              <button type="button" class="secondary-action" data-action="cancel-fit">取消试装</button>
              <button type="button" class="primary-action" data-action="confirm-fit">确认安装</button>
            </div>
          </div>
        </div>
      </section>
      <section class="app-page hud-page" data-page="hud" aria-label="骑行 HUD" hidden>
        <div class="hud-shell instrument-frame">
          <div class="studio-stage hud-stage">
            <div class="bike-stage" data-bike-stage="hud" aria-label="试骑三维场景"></div>
            <div class="ride-hud" data-ride-hud>
              <div class="hud-rank">
                <div class="rk"><b data-ride-rank>9</b><span>/ <i data-ride-riders>12</i></span></div>
                <div class="tm hud-card">⏱ <span data-ride-time>00:00.0</span></div>
                <div class="gap hud-card"><span class="dot-front">●</span>前车 —<span class="dot-rear">●</span>后车 <em data-ride-gap>4.6s</em> <span data-ride-draft>领骑破风</span></div>
              </div>
              <div class="hud-map hud-card">
                <svg width="190" height="120" viewBox="0 0 196 128" fill="none" aria-hidden="true">
                  <path d="M36 96 C14 74 22 38 58 26 C98 12 152 16 170 46 C186 74 166 102 130 110 C92 118 52 118 36 96 Z" stroke="rgba(255,255,255,.3)" stroke-width="7"/>
                  <path d="M36 96 C14 74 22 38 58 26 C98 12 152 16 170 46 C186 74 166 102 130 110 C92 118 52 118 36 96 Z" stroke="rgba(255,255,255,.85)" stroke-width="2.5"/>
                  <path data-ride-map-prog d="M58 26 C98 12 152 16 170 46 C182 66 172 90 150 102" stroke="#e0342b" stroke-width="4" stroke-linecap="round"/>
                  <g><rect x="46" y="18" width="10" height="10" fill="#fff"/><path d="M46 18h5v5h-5zM51 23h5v5h-5z" fill="#111"/></g>
                  <g data-ride-arrow transform="translate(150,44) rotate(38)"><path d="M0 -9 L14 0 L0 9 L4 0 Z" fill="#e0342b" stroke="#fff" stroke-width="1.4"/></g>
                  <circle cx="64" cy="24" r="4" fill="#8fb8e8" stroke="#fff" stroke-width="1.2"/>
                </svg>
                <div class="cap">小川藏线 · 赛段 2/4</div>
              </div>
              <div class="hud-env hud-card"><span><i data-ride-env-icon>☀</i> <b data-ride-env-label>晴日</b></span><span class="sep">|</span><span>侧风 <b data-ride-wind>2.1</b> m/s</span><span class="sep">|</span><span data-ride-clock>14:32</span></div>
              <div class="hud-dash">
                <div class="hud-side hud-card">
                  <div class="big"><b data-ride-cadence>0</b><span>RPM</span></div>
                  <div class="tag" data-ride-state>准 备</div>
                  <div class="vline"></div>
                  <div class="sm"><span>功率</span><b data-ride-power>0 W</b></div>
                  <div class="sm"><span>坡度</span><b data-ride-grade>0%</b></div>
                </div>
                <div class="gauge">
                  <svg viewBox="0 0 232 180" data-ride-gauge aria-hidden="true">
                    <circle cx="116" cy="92" r="86" fill="rgba(8,10,12,.78)" stroke="rgba(255,255,255,.14)" stroke-width="1.5"/>
                    <g data-ride-ticks></g>
                    <path data-ride-base fill="none" stroke="rgba(255,255,255,.14)" stroke-width="7" stroke-linecap="round"/>
                    <path data-ride-arc fill="none" stroke="#e0342b" stroke-width="7" stroke-linecap="round"/>
                    <line data-ride-needle stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>
                    <circle cx="116" cy="92" r="7" fill="#fff"/>
                  </svg>
                  <div class="num"><b data-testid="ride-speed" data-ride-speed>0</b><span>KM/H</span></div>
                </div>
                <div class="hud-side hud-card">
                  <div class="energy"><div class="bar"><i data-ride-energy-bar></i></div><div class="lb"><span>⚡ 能量</span><b data-ride-energy>100%</b></div></div>
                  <div class="vline"></div>
                  <div class="sm"><span>心率</span><b data-ride-hr>98 bpm</b></div>
                  <div class="sm"><span>已骑行</span><b data-ride-dist>0.0 km</b></div>
                </div>
              </div>
              <div class="ride-hint"><kbd>↑</kbd>加速 <kbd>↓</kbd>刹车 <kbd>空格</kbd>摇车 <kbd>C</kbd>切换视角 <kbd>Esc</kbd>返回装车</div>
              <div class="ride-controls">
                <button type="button" class="primary-action ride-toggle" data-action="start-ride" aria-pressed="true">结束试骑</button>
                <button type="button" class="secondary-action" data-action="ride-camera" data-testid="ride-camera">👁 视角：跟随</button>
                <button type="button" class="secondary-action" data-action="ride-record" aria-pressed="false">● 录制骑行</button>
                <button type="button" class="secondary-action" data-action="return-workshop">返回装车</button>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section class="app-page avatar-page" data-page="avatar" aria-label="角色管理" hidden>
        <div class="avatar-layout instrument-frame">
          <aside class="avatar-side">
            <div class="panel-title">
              <div><span class="eyebrow">RIDER GARAGE</span><h2>角色管理</h2></div>
              <span class="avatar-count" data-avatar-count>0 / 8 个形象</span>
            </div>
            <section class="control-section avatar-list-section">
              <div class="section-heading"><h3>形象列表</h3><span>本地持久化</span></div>
              <div class="avatar-list" data-avatar-list></div>
              <button type="button" class="secondary-action" data-action="avatar-create">＋ 新建形象</button>
              <button type="button" class="secondary-action" data-action="avatar-photo">📷 照片生成形象</button>
              <button type="button" class="secondary-action" data-action="avatar-portrait" data-portrait-button>生成拟人化立绘</button>
              <p class="portrait-hint" data-portrait-hint>检查本机 ComfyUI 中…</p>
              <img class="portrait-image" data-portrait-image hidden alt="拟人化立绘（仅存于本页内存）">
            </section>
            <section class="control-section rider-list-section">
              <div class="section-heading"><h3>骑行视点档案</h3><span data-rider-count>0 / 8 个档案</span></div>
              <div class="avatar-list" data-rider-list></div>
              <button type="button" class="secondary-action" data-action="rider-create">＋ 新建骑手档案</button>
            </section>
            <section class="control-section rider-prefs-section">
              <div class="section-heading"><h3>视点偏好</h3><span>VIEW PREFS</span></div>
              <p class="rider-prefs-cap" data-rider-prefs-name>—</p>
              <div class="option-grid three-columns" data-rider-enums="cameraDefault"></div>
              <div class="option-grid two-columns" data-rider-enums="handedness"></div>
              <div class="option-grid three-columns" data-rider-enums="posture"></div>
            </section>
          </aside>
          <div class="avatar-editor">
            <div class="avatar-editor-head">
              <span class="eyebrow">AVATAR STUDIO</span>
              <input class="avatar-name-input" data-avatar-name type="text" maxlength="24" placeholder="形象名称" aria-label="形象名称">
            </div>
            <div class="avatar-scroll">
              <section class="control-section">
                <div class="section-heading"><h3>身材</h3><span>BODY</span></div>
                <div class="range-section">
                  <label class="range-control"><span>身高<output>175cm</output></span><input type="range" data-avatar-range="body.heightCm" min="150" max="200" step="1" data-avatar-unit="cm"></label>
                  <label class="range-control"><span>体型指数<output>50</output></span><input type="range" data-avatar-range="body.weightIndex" min="0" max="100" step="1"></label>
                  <label class="range-control"><span>纤细感<output>30</output></span><input type="range" data-avatar-range="body.bodyShape.slim" min="0" max="100" step="1"></label>
                  <label class="range-control"><span>运动感<output>50</output></span><input type="range" data-avatar-range="body.bodyShape.athletic" min="0" max="100" step="1"></label>
                  <label class="range-control"><span>壮硕感<output>20</output></span><input type="range" data-avatar-range="body.bodyShape.sturdy" min="0" max="100" step="1"></label>
                  <label class="range-control"><span>臂长比例<output>1.00×</output></span><input type="range" data-avatar-range="body.armRatio" min="90" max="110" step="1" data-avatar-scale="0.01" data-avatar-unit="×"></label>
                  <label class="range-control"><span>腿长比例<output>1.00×</output></span><input type="range" data-avatar-range="body.legRatio" min="90" max="110" step="1" data-avatar-scale="0.01" data-avatar-unit="×"></label>
                </div>
              </section>
              <section class="control-section">
                <div class="section-heading"><h3>脸型</h3><span>FACE</span></div>
                <div class="option-grid three-columns" data-avatar-enums="head.faceShape"></div>
              </section>
              <section class="control-section">
                <div class="section-heading"><h3>发型</h3><span>HAIR STYLE</span></div>
                <div class="option-grid four-columns" data-avatar-enums="head.hairStyle"></div>
                <div class="swatch-grid" data-avatar-swatches="head.hairColor"></div>
              </section>
              <section class="control-section">
                <div class="section-heading"><h3>肤色</h3><span>SKIN TONE</span></div>
                <div class="swatch-grid" data-avatar-swatches="head.skinTone"></div>
              </section>
              <section class="control-section">
                <div class="section-heading"><h3>头盔</h3><span>HELMET</span></div>
                <div class="option-grid three-columns" data-avatar-enums="gear.helmet"></div>
              </section>
              <section class="control-section">
                <div class="section-heading"><h3>骑行服</h3><span>JERSEY</span></div>
                <div class="option-grid three-columns" data-avatar-enums="gear.jersey.style"></div>
                <label class="avatar-check"><input type="checkbox" data-avatar-flag="gear.jersey.usePaintLink"> <span>联动当前涂装主色 / 副色</span></label>
                <div class="avatar-overrides" data-avatar-overrides>
                  <label><span>上衣主色覆盖</span><input class="hex-input" data-avatar-hex="gear.jersey.primaryOverride" placeholder="#E9E7E2" maxlength="7"></label>
                  <label><span>副色覆盖</span><input class="hex-input" data-avatar-hex="gear.jersey.secondaryOverride" placeholder="#C8A96A" maxlength="7"></label>
                </div>
              </section>
              <section class="control-section">
                <div class="section-heading"><h3>手套</h3><span>GLOVES</span></div>
                <div class="option-grid three-columns" data-avatar-enums="gear.gloves"></div>
              </section>
              <section class="control-section">
                <div class="section-heading"><h3>锁鞋</h3><span>SHOES</span></div>
                <div class="option-grid three-columns" data-avatar-enums="gear.shoes"></div>
              </section>
              <section class="control-section">
                <div class="section-heading"><h3>五官微调</h3><span>FEATURES</span></div>
                <div class="range-section">
                  <label class="range-control"><span>眉粗细<output>50</output></span><input type="range" data-avatar-range="head.brow.thickness" min="0" max="100" step="1"></label>
                  <label class="range-control"><span>眉角度<output>0°</output></span><input type="range" data-avatar-range="head.brow.angle" min="-30" max="30" step="1" data-avatar-unit="°"></label>
                  <label class="range-control"><span>眉高度<output>0</output></span><input type="range" data-avatar-range="head.brow.height" min="-10" max="10" step="1"></label>
                  <label class="range-control"><span>眼睛大小<output>100%</output></span><input type="range" data-avatar-range="head.eyes.size" min="60" max="140" step="1" data-avatar-unit="%"></label>
                  <label class="range-control"><span>眼距<output>0</output></span><input type="range" data-avatar-range="head.eyes.spacing" min="-15" max="15" step="1"></label>
                  <label class="range-control"><span>双眼皮<output>50%</output></span><input type="range" data-avatar-range="head.eyes.lidFold" min="0" max="100" step="1" data-avatar-unit="%"></label>
                  <label class="range-control"><span>鼻宽<output>50</output></span><input type="range" data-avatar-range="head.nose.width" min="0" max="100" step="1"></label>
                  <label class="range-control"><span>鼻长<output>50</output></span><input type="range" data-avatar-range="head.nose.length" min="0" max="100" step="1"></label>
                  <label class="range-control"><span>嘴宽<output>50</output></span><input type="range" data-avatar-range="head.mouth.width" min="0" max="100" step="1"></label>
                  <label class="range-control"><span>嘴角<output>0°</output></span><input type="range" data-avatar-range="head.mouth.curve" min="-30" max="30" step="1" data-avatar-unit="°"></label>
                </div>
              </section>
              <button type="button" class="primary-action" data-action="avatar-apply">应用当前形象到骑手</button>
            </div>
          </div>
        </div>
      </section>
    </main>

    <section class="saved-builds instrument-frame" aria-labelledby="saved-builds-title">
      <div class="saved-heading"><div><span class="eyebrow">LOCAL GARAGE</span><h2 id="saved-builds-title">已保存方案</h2></div><span data-saved-count>0 台整车</span></div>
      <div class="saved-list" data-saved-list></div>
    </section>
    <!-- 照片生成形象弹窗：置于模板顶层，避免 panel 祖先的 transform/filter 破坏 position:fixed -->
    <div class="photo-modal" data-photo-modal hidden>
      <div class="photo-modal-card" role="dialog" aria-label="照片生成形象">
        <div class="photo-modal-head">
          <div><span class="eyebrow">PHOTO TO AVATAR</span><h3>照片生成形象（估算）</h3></div>
          <button type="button" class="text-button" data-action="photo-close">✕ 关闭</button>
        </div>
        <p class="photo-privacy">🔒 照片仅在本机处理，不会上传。原始文件用完即释放，不写入本地存储；分享链接不携带任何照片数据。LOGAN CYCLING CLUB</p>
        <p class="photo-style-note">这是风格化映射，不是照片复刻。可选增强「生成拟人化立绘」仅向本机 ComfyUI 发送文字参数，不会发送照片字节。</p>
        <div class="photo-source">
          <label class="photo-source-item"><span>📷 照片（jpg / png / webp，≤10MB，≥256px）</span><input type="file" accept="image/jpeg,image/png,image/webp" data-photo-file></label>
          <label class="photo-source-item"><span>🎬 视频（mp4 / webm / mov，≤10MB，≤60s，自动取最清晰帧）</span><input type="file" accept="video/mp4,video/webm,video/quicktime" data-photo-video></label>
        </div>
        <div class="photo-status" data-photo-status>等待选择照片或视频。</div>
        <div class="photo-confirm" data-photo-confirm hidden>
          <p class="photo-confirm-note">以下均为<b>估算值，可手动修正</b>；保存后可在捏捏编辑器微调。</p>
          <div class="photo-confirm-grid">
            <div class="photo-stage" data-photo-stage></div>
            <ul class="photo-estimates" data-photo-estimates></ul>
          </div>
          <div class="photo-actions">
            <button type="button" class="primary-action" data-action="photo-save">确认并存入形象库</button>
            <button type="button" class="secondary-action" data-action="photo-cancel">放弃本次估算</button>
          </div>
        </div>
      </div>
    </div>
    <div class="toast-region" aria-live="polite" aria-atomic="true"><div class="app-toast" role="status" data-toast></div></div>
  `;

  const sharedSummary = query('[data-shared-summary]');

  function query<T extends HTMLElement = HTMLElement>(selector: string): T {
    const element = root.querySelector<T>(selector);
    if (!element) throw new Error(`LOGAN UI: missing element ${selector}`);
    return element;
  }

  function setText(selector: string, value: string | number): void {
    query(selector).textContent = String(value);
  }

  function setPressed(selector: string, isSelected: (element: HTMLElement) => boolean): void {
    root.querySelectorAll<HTMLElement>(selector).forEach((element) => {
      const selected = isSelected(element);
      element.setAttribute('aria-pressed', String(selected));
      element.classList.toggle('is-selected', selected);
    });
  }

  function scopeOptionSelectors(view: AppView): void {
    const attributes = [
      ['data-frame-id', 'data-inactive-frame-id'],
      ['data-groupset-id', 'data-inactive-groupset-id'],
      ['data-wheel-id', 'data-inactive-wheel-id']
    ] as const;
    root.querySelectorAll<HTMLElement>('[data-page]').forEach((page) => {
      const active = page.dataset.page === view;
      page.querySelectorAll<HTMLElement>(
        '[data-frame-id],[data-groupset-id],[data-wheel-id],[data-inactive-frame-id],[data-inactive-groupset-id],[data-inactive-wheel-id]'
      ).forEach((element) => {
        attributes.forEach(([live, inactive]) => {
          if (active && element.hasAttribute(inactive)) {
            element.setAttribute(live, element.getAttribute(inactive) ?? '');
            element.removeAttribute(inactive);
          } else if (!active && element.hasAttribute(live)) {
            element.setAttribute(inactive, element.getAttribute(live) ?? '');
            element.removeAttribute(live);
          }
        });
      });
    });
  }

  type ToastTone = 'success' | 'warning' | 'danger' | 'info';

  function showToast(message: string, tone: ToastTone = 'info'): void {
    const toast = query('[data-toast]');
    window.clearTimeout(toastTimer);
    toast.textContent = message;
    toast.dataset.tone = tone;
    toast.classList.add('is-visible');
    toastTimer = window.setTimeout(() => {
      toast.classList.remove('is-visible');
      toast.textContent = '';
    }, 2800);
  }

  function activePaintColor(): string {
    return currentState.paint[currentState.paint.activeZone];
  }

  function activePresetId(): string {
    const match = PAINT_PRESETS.find((preset) => preset.paint.primary === currentState.paint.primary
      && preset.paint.secondary === currentState.paint.secondary
      && preset.paint.accent === currentState.paint.accent
      && preset.paint.finish === currentState.paint.finish
      && preset.paint.material === currentState.paint.material);
    return match ? match.id : '';
  }

  function updateZoneColor(color: string): void {
    const zone = currentState.paint.activeZone;
    store.setPaint({ [zone]: color } as Partial<PaintConfig>);
  }

  function renderPaintTabs(): void {
    const page = query('[data-page="paint"]');
    page.dataset.activePaintTab = paintTab;
    root.querySelectorAll<HTMLElement>('[data-paint-tab]').forEach((button) => {
      const selected = button.dataset.paintTab === paintTab;
      button.setAttribute('aria-selected', String(selected));
      button.classList.toggle('is-selected', selected);
    });
    root.querySelectorAll<HTMLElement>('[data-paint-panel]').forEach((panel) => {
      const kind = panel.dataset.paintPanel;
      panel.hidden = paintTab === 'design' ? kind !== 'design'
        : paintTab === 'logo' ? kind === 'design'
        : false;
    });
  }

  function renderGearStrip(): void {
    const strip = query('[data-gear-strip]');
    const trigger = query('[data-action="gear-demo"]');
    strip.hidden = !gearOpen;
    trigger.setAttribute('aria-expanded', String(gearOpen));
    trigger.classList.toggle('is-open', gearOpen);
    if (!gearOpen) return;

    const groupset = summary.groupset;
    const rings = parseTeeth(groupset.crank).sort((a, b) => b - a);
    const cogBounds = parseTeeth(groupset.cassette);
    const chainrings = rings.length > 0 ? rings : [50];
    const minCog = cogBounds.length > 0 ? Math.min(...cogBounds) : 11;
    const maxCog = cogBounds.length > 0 ? Math.max(...cogBounds) : 34;
    const speeds = 12;
    const cogs = Array.from({ length: speeds }, (_, i) =>
      Math.round(minCog + ((maxCog - minCog) * i) / (speeds - 1)));

    const cog = cogs[(gear - 1) % speeds];
    const ring = chainrings[gear <= 6 ? 0 : Math.min(1, chainrings.length - 1)];
    const ratio = ring / cog;
    const minRatio = Math.min(...chainrings) / maxCog;
    const maxRatio = Math.max(...chainrings) / minCog;

    setText('[data-gear-ring]', `${ring}T`);
    setText('[data-gear-cog]', `${cog}T`);
    setText('[data-gear-ratio]', ratio.toFixed(2));
    setText('[data-gear-min]', minRatio.toFixed(2));
    setText('[data-gear-max]', maxRatio.toFixed(2));
    setText('[data-gear-step]', `${String(gear).padStart(2, '0')} / ${speeds}`);
    setText('[data-gear-indicator]', `${String(gear).padStart(2, '0')} / ${speeds}`);
    const span = maxRatio - minRatio;
    const pct = span > 0 ? ((ratio - minRatio) / span) * 100 : 0;
    query<HTMLElement>('[data-gear-bar]').style.width = `${Math.max(0, Math.min(100, pct))}%`;
  }

  function metricTitles(): { weight: string; price: string } {
    const parts: Array<[string, { weight: number; price: number }]> = [
      ['车架', summary.frame],
      ['套件', summary.groupset],
      ['前轮', summary.frontWheel],
      ['后轮', summary.rearWheel]
    ];
    const weightLines = parts.map(([label, part]) => `${label} ${part.weight.toFixed(3)} kg`);
    const priceLines = parts.map(([label, part]) => `${label} ¥ ${money.format(part.price)}`);
    return {
      weight: `${weightLines.join('\n')}\n合计 ${summary.weight.toFixed(3)} kg`,
      price: `${priceLines.join('\n')}\n合计 ¥ ${money.format(summary.price)}`
    };
  }

  function renderSavedBuilds(): void {
    const builds = store.getSavedBuilds();
    const list = query('[data-saved-list]');
    list.replaceChildren();
    setText('[data-saved-count]', `${builds.length} 台整车`);
    if (builds.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'saved-empty';
      empty.textContent = '尚无保存方案。完成配置后，为整车命名并保存。';
      list.append(empty);
      return;
    }
    builds.forEach((build) => {
      const card = document.createElement('article');
      card.className = 'saved-card';
      const info = document.createElement('div');
      const title = document.createElement('h3');
      title.textContent = build.name;
      const meta = document.createElement('p');
      meta.textContent = `${dateFormatter.format(new Date(build.savedAt))} · ${build.state.frameId}`;
      info.append(title, meta);
      const actions = document.createElement('div');
      actions.className = 'saved-card-actions';
      const load = document.createElement('button');
      load.type = 'button';
      load.dataset.loadBuild = build.id;
      load.textContent = '载入';
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.dataset.deleteBuild = build.id;
      remove.className = 'danger-text';
      remove.textContent = '删除';
      remove.setAttribute('aria-label', `删除方案 ${build.name}`);
      actions.append(load, remove);
      card.append(info, actions);
      list.append(card);
    });
  }

  function renderFittingStrip(): void {
    const strip = query('[data-fit-strip]');
    const scrollLeft = strip.scrollLeft;
    if (fitCategory === 'complete') {
      strip.innerHTML = frames.map((frame) => `
        <button type="button" class="fit-card fit-frame-card" data-frame-id="${escapeHtml(frame.id)}" aria-pressed="${frame.id === currentState.frameId}">
          <span class="fit-card-graphic frame-graphic" aria-hidden="true"></span>
          <small>${escapeHtml(frame.brand)}</small><strong>${escapeHtml(frame.name)}</strong><span>${escapeHtml(frame.position)}</span>
        </button>`).join('');
    } else if (fitCategory === 'groupset') {
      strip.innerHTML = groupsets.map((groupset) => `
        <button type="button" class="fit-card" data-groupset-id="${escapeHtml(groupset.id)}" aria-pressed="${groupset.id === currentState.groupsetId}">
          <span class="fit-card-graphic gear-graphic" aria-hidden="true"></span>
          <small> electronic groupset</small><strong>${escapeHtml(groupset.name)}</strong><span>${escapeHtml(groupset.crank)} · ${escapeHtml(groupset.cassette)}</span>
        </button>`).join('');
    } else {
      const axle: Axle = fitMode === 'rear' ? 'rear' : 'front';
      strip.innerHTML = wheels.map((wheel) => `
        <button type="button" class="fit-card wheel-fit-card" data-wheel-id="${escapeHtml(wheel.id)}" data-axle="${axle}" aria-pressed="${wheel.id === currentState[`${axle}WheelId`]}">
          <span class="fit-card-graphic wheel-graphic" style="--rim-depth:${Math.max(3, Math.round(wheel.depth / 8))}px" aria-hidden="true"></span>
          <small>${escapeHtml(wheel.brand)} · ${escapeHtml(wheel.depth)} MM</small><strong>${escapeHtml(wheel.model)}</strong><span>${escapeHtml(wheel.feature)}</span>
        </button>`).join('');
    }
    strip.scrollLeft = scrollLeft;
    setPressed('[data-fit-category]', (button) => button.dataset.fitCategory === fitCategory);
    setPressed('[data-fit-mode]', (button) => button.dataset.fitMode === fitMode);
    scopeOptionSelectors(currentView);
  }

  function selectedFittingWheel(): WheelSet {
    const axle: Axle = fitMode === 'rear' ? 'rear' : 'front';
    return axle === 'front' ? summary.frontWheel : summary.rearWheel;
  }

  function renderState(state: BuildState): void {
    currentState = cloneState(state);
    summary = store.getSummary();
    const { paint } = currentState;
    scopeOptionSelectors(currentView);

    setPressed('[data-frame-id]', (button) => button.dataset.frameId === currentState.frameId);
    root.querySelectorAll<HTMLElement>('[data-geo-row]').forEach((row) => {
      row.classList.toggle('is-current', row.dataset.geoRow === currentState.frameId);
    });
    setPressed('[data-groupset-id]', (button) => button.dataset.groupsetId === currentState.groupsetId);
    root.querySelectorAll<HTMLElement>('[data-wheel-id]').forEach((button) => {
      if (button.closest('[data-fit-strip]')) return;
      const axle = button.dataset.axle;
      const selected = axle === 'rear'
        ? button.dataset.wheelId === currentState.rearWheelId
        : button.dataset.wheelId === currentState.frontWheelId;
      button.setAttribute('aria-pressed', String(selected));
      button.classList.toggle('is-selected', selected);
    });
    setText('[data-current-wheel="front"]', `${summary.frontWheel.brand} ${summary.frontWheel.model}`);
    setText('[data-current-wheel="rear"]', `${summary.rearWheel.brand} ${summary.rearWheel.model}`);

    setText('[data-stage-frame-name]', summary.frame.name.toUpperCase());
    setText('[data-stage-frame-brand]', summary.frame.brand);
    setText('[data-stage-frame-position]', summary.frame.position);
    setText('[data-paint-frame-name]', summary.frame.name.toUpperCase());
    setText('[data-testid="weight"]', `${summary.weight.toFixed(3)} kg`);
    setText('[data-testid="price"]', `¥ ${money.format(summary.price)}`);
    const titles = metricTitles();
    query('[data-metric-cell="weight"]').title = titles.weight;
    query('[data-metric-cell="price"]').title = titles.price;

    (Object.keys(ATTRIBUTE_LABELS) as AttributeKey[]).forEach((key) => {
      const value = summary.attributes[key];
      setText(`[data-workshop-attribute="${key}"]`, Math.round(value));
      query<HTMLElement>(`[data-workshop-bar="${key}"]`).style.width = `${Math.max(0, Math.min(100, value))}%`;
      setText(`[data-fit-attribute="${key}"]`, Math.round(value));
      query<HTMLElement>(`[data-fit-bar="${key}"]`).style.width = `${Math.max(0, Math.min(100, value))}%`;
      const difference = value - fittingAttributes[key];
      const delta = query(`[data-fit-delta="${key}"]`);
      delta.textContent = formatDelta(difference);
      delta.className = difference > 0.05 ? 'delta-up' : difference < -0.05 ? 'delta-down' : 'delta-even';
    });

    setPressed('[data-paint-zone]', (button) => button.dataset.paintZone === paint.activeZone);
    setPressed('[data-color]', (button) => button.dataset.color?.toUpperCase() === activePaintColor().toUpperCase());
    setPressed('[data-preset-id]', (button) => button.dataset.presetId === activePresetId());
    setPressed('[data-material]', (button) => button.dataset.material === paint.material);
    setPressed('[data-finish]', (button) => button.dataset.finish === paint.finish);
    setPressed('[data-split]', (button) => button.dataset.split === paint.splitMode);
    setText('[data-active-zone-label]', ZONE_LABELS[paint.activeZone]);
    query<HTMLInputElement>('[data-paint-hex]').value = activePaintColor().toUpperCase();
    query<HTMLInputElement>('[data-paint-color-input]').value = activePaintColor();
    (Object.keys(ZONE_LABELS) as PaintZone[]).forEach((zone) => {
      query<HTMLElement>(`[data-zone-swatch="${zone}"]`).style.backgroundColor = paint[zone];
    });

    const ranges: Array<keyof Pick<PaintConfig, 'gradient' | 'split1' | 'split2' | 'angle1' | 'angle2'>> = [
      'gradient', 'split1', 'split2', 'angle1', 'angle2'
    ];
    ranges.forEach((key) => {
      const input = query<HTMLInputElement>(`[data-paint-range="${key}"]`);
      input.value = String(paint[key]);
      const min = Number(input.min);
      const max = Number(input.max);
      const rangeSpan = max - min;
      const fill = rangeSpan > 0 ? ((Number(input.value) - min) / rangeSpan) * 100 : 0;
      input.style.setProperty('--lb-fill', `${Math.max(0, Math.min(100, fill))}%`);
      const suffix = key.startsWith('angle') ? '°' : '%';
      setText(`[data-range-output="${key}"]`, `${paint[key]}${suffix}`);
      input.disabled = paint.splitMode === 'single'
        || (paint.splitMode === 'dual' && (key === 'split2' || key === 'angle2'));
      input.closest('.range-control')?.classList.toggle('is-disabled', input.disabled);
    });

    const materialNames: Record<PaintMaterial, string> = { solid: '纯色漆', crackle: '冰裂', chameleon: '变色龙' };
    const finishNames: Record<PaintFinish, string> = { gloss: '亮光', pearl: '珠光', metallic: '金属', matte: '哑光' };
    const splitNames: Record<SplitMode, string> = { single: '单拼', dual: '双拼', triple: '三拼' };
    setText('[data-paint-spec]', `${splitNames[paint.splitMode]} / ${materialNames[paint.material]} / ${finishNames[paint.finish]}`);
    setText('[data-paint-colors]', `${paint.primary} · ${paint.secondary} · ${paint.accent}`);
    query<HTMLElement>('[data-logo-color-chip]').style.backgroundColor = paint.logo;

    const weightDifference = summary.weight - fittingWeight;
    setText('[data-fit-weight-delta]', `${weightDifference > 0 ? '+' : ''}${weightDifference.toFixed(3)} kg`);
    const priceDifference = summary.price - fittingPrice;
    setText('[data-fit-price-delta]', `${priceDifference > 0 ? '+' : ''}¥ ${money.format(priceDifference)}`);
    setText('[data-fit-frame]', `${summary.frame.brand} ${summary.frame.name}`);
    setText('[data-fit-groupset]', summary.groupset.name);
    setText('[data-fit-front]', `${summary.frontWheel.model} / ${summary.frontWheel.depth} mm`);
    setText('[data-fit-rear]', `${summary.rearWheel.model} / ${summary.rearWheel.depth} mm`);
    setText('[data-fit-crosswind]', selectedFittingWheel().crosswind);
    setText('[data-fit-selection-label]', fitCategory === 'wheels'
      ? fitMode === 'all' ? '整套轮组试装' : fitMode === 'front' ? '前轮试装' : '后轮试装'
      : fitCategory === 'complete' ? '整车车架试装' : '传动套件试装');
    setText('[data-fit-selection-name]', fitCategory === 'complete'
      ? `${summary.frame.brand} ${summary.frame.name}`
      : fitCategory === 'groupset' ? summary.groupset.name : `${selectedFittingWheel().brand} ${selectedFittingWheel().model}`);

    renderGearStrip();
    renderFittingStrip();
    renderSavedBuilds();
  }

  function closeWheelPickers(): void {
    root.querySelectorAll<HTMLElement>('[data-wheel-popover]').forEach((popover) => { popover.hidden = true; });
    root.querySelectorAll<HTMLElement>('[data-action="open-wheels"]').forEach((button) => {
      button.setAttribute('aria-expanded', 'false');
      button.closest('.wheel-picker-wrap')?.classList.remove('is-open');
    });
  }

  function captureFittingBaseline(): void {
    fittingSnapshot = cloneState(store.getState());
    const baseline = store.getSummary();
    fittingAttributes = cloneAttributes(baseline.attributes);
    fittingWeight = baseline.weight;
    fittingPrice = baseline.price;
  }

  function restoreBuild(state: BuildState): void {
    store.setFrame(state.frameId);
    store.setWheel('front', state.frontWheelId);
    store.setWheel('rear', state.rearWheelId);
    store.setGroupSet(state.groupsetId);
    store.setPaint({ ...state.paint });
  }

  function cancelFitting(): void {
    if (!fittingSnapshot) captureFittingBaseline();
    if (fittingSnapshot) restoreBuild(fittingSnapshot);
    showToast('已取消试装，恢复进入本页时的配置', 'info');
  }

  /* ===== 角色 P0：形象库 + 编辑面板（规格 5.1/5.2） ===== */
  const avatarStore = createAvatarStore();
  let avatarEditId: string | null = avatarStore.getActiveAvatarId();

  /* ===== 需求8 P1：照片/视频 → 拟人化角色（方案A 本地启发式，规格 §2.0/§2.1/§2.4） ===== */
  const photoModal = query('[data-photo-modal]');
  const photoStatus = query('[data-photo-status]');
  const photoConfirm = query('[data-photo-confirm]');
  const photoStage = query('[data-photo-stage]');
  const photoEstimates = query('[data-photo-estimates]');
  const photoFileInput = root.querySelector<HTMLInputElement>('[data-photo-file]');
  const photoVideoInput = root.querySelector<HTMLInputElement>('[data-photo-video]');
  let photoPreviewConfig: AvatarConfig | null = null;
  let photoObjectUrls: string[] = [];
  let photoVideoEl: HTMLVideoElement | null = null;
  let photoRestoreAvatarId: string | null = null;

  const PHOTO_PREVIEW_MAX_SIDE = 512;
  const PHOTO_NAME = '照片形象';

  const HAIR_CLASS_LABELS: Record<string, string> = { long: '长发', short: '短发', buzz: '极短' };

  function releasePhotoResources(): void {
    photoPreviewConfig = null;
    for (const url of photoObjectUrls) URL.revokeObjectURL(url);
    photoObjectUrls = [];
    if (photoVideoEl) {
      photoVideoEl.pause();
      photoVideoEl.removeAttribute('src');
      photoVideoEl.load();
      photoVideoEl = null;
    }
  }

  function resetPhotoInputs(): void {
    if (photoFileInput) photoFileInput.value = '';
    if (photoVideoInput) photoVideoInput.value = '';
  }

  function openPhotoModal(): void {
    photoModal.hidden = false;
    photoConfirm.hidden = true;
    photoStatus.textContent = '等待选择照片或视频。';
    resetPhotoInputs();
  }

  function restoreRiderAvatar(): void {
    const activeId = photoRestoreAvatarId ?? avatarStore.getActiveAvatarId();
    const active = avatarStore.getAvatars().find((item) => item.id === activeId);
    if (active) bike.setRiderAvatar?.(active);
  }

  function closePhotoModal(): void {
    releasePhotoResources();
    restoreRiderAvatar();
    photoConfirm.hidden = true;
    photoModal.hidden = true;
    mountActiveBike(); // 渲染器曾被预览抢占，关闭后挂回当前视图主舞台
  }

  function rasterFromSource(source: CanvasImageSource, sourceWidth: number, sourceHeight: number): RasterPixels {
    const scale = Math.min(1, PHOTO_PREVIEW_MAX_SIDE / Math.max(sourceWidth, sourceHeight));
    const w = Math.max(1, Math.round(sourceWidth * scale));
    const h = Math.max(1, Math.round(sourceHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('canvas 2d 上下文不可用');
    ctx.drawImage(source, 0, 0, w, h);
    const imageData = ctx.getImageData(0, 0, w, h);
    return { width: w, height: h, data: imageData.data };
  }

  function mountPreview(config: AvatarConfig): void {
    photoStage.innerHTML = '';
    const stage = document.createElement('div');
    stage.className = 'photo-stage-inner';
    photoStage.appendChild(stage);
    bike.mount(stage);
    bike.setViewMode('full');
    // setRiderAvatar 内部 buildRider 会以影棚默认可见性(false)重建骑手，
    // 必须先重建、后用 rider 机位亮起，否则确认页预览是空车（lead 验收缺陷修复）。
    bike.setRiderAvatar?.(config);
    bike.focusStudio?.('riderFull');
    requestAnimationFrame(() => {
      if (!photoModal.hidden) bike.resize();
    });
  }

  function showPhotoEstimate(config: AvatarConfig, confidence: number, estimates: AvatarEstimates): void {
    photoPreviewConfig = config;
    photoRestoreAvatarId = avatarStore.getActiveAvatarId();
    const hairLabels = AVATAR_ENUM_OPTIONS['head.hairStyle'].labels;
    const hairClassLabel = HAIR_CLASS_LABELS[estimates.hairClass] ?? estimates.hairClass;
    const estimateTag = '估算值，可手动修正';
    photoEstimates.innerHTML = `
      <li><span>肤色</span><b><i class="photo-swatch" style="--swatch:${estimates.skinTone}"></i>${estimates.skinTone}</b><small>${estimateTag}</small></li>
      <li><span>发色</span><b><i class="photo-swatch" style="--swatch:${estimates.hairColor}"></i>${estimates.hairColor}</b><small>${estimates.hairColorConfident ? estimateTag : '暗像素不足，取中性发色，建议手动修正'}</small></li>
      <li><span>发型</span><b>${hairClassLabel} → ${escapeHtml(hairLabels[estimates.hairStyle] ?? estimates.hairStyle)}</b><small>${estimateTag}</small></li>
      <li><span>身高</span><b>${estimates.heightCm}cm</b><small>${estimateTag}</small></li>
      <li><span>体重感</span><b>${estimates.weightIndex} / 100</b><small>${estimateTag}</small></li>
      <li><span>置信度</span><b>${confidence}%</b><small>低于阈值将拒绝生成</small></li>
    `;
    photoStatus.textContent = `✅ 本机估算完成（置信度 ${confidence}%）。这是风格化映射，不是照片复刻。`;
    photoConfirm.hidden = false;
    mountPreview(config);
  }

  async function handlePhotoFile(file: File): Promise<void> {
    const fileCheck = validatePhotoFile({ type: file.type, size: file.size });
    if (!fileCheck.ok) {
      photoStatus.textContent = `❌ ${fileCheck.reason}`;
      return;
    }
    photoStatus.textContent = '正在本机解析照片（不上传）…';
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(file);
    } catch {
      photoStatus.textContent = '❌ 图片解码失败，请换一张照片';
      return;
    }
    const dimensionCheck = validateImageDimensions(bitmap.width, bitmap.height);
    if (!dimensionCheck.ok) {
      bitmap.close();
      photoStatus.textContent = `❌ ${dimensionCheck.reason}`;
      return;
    }
    const pixels = rasterFromSource(bitmap, bitmap.width, bitmap.height);
    bitmap.close();
    const result = estimateAvatarFromPhoto(pixels, PHOTO_NAME);
    if (!result.ok) {
      photoStatus.textContent = `❌ ${result.reason}`;
      return;
    }
    showPhotoEstimate(result.config, result.confidence, result.estimates);
  }

  function seekVideo(video: HTMLVideoElement, time: number): Promise<void> {
    return new Promise((resolve) => {
      const onSeeked = (): void => {
        video.removeEventListener('seeked', onSeeked);
        resolve();
      };
      video.addEventListener('seeked', onSeeked);
      video.currentTime = time;
    });
  }

  async function handleVideoFile(file: File): Promise<void> {
    const preCheck = validateVideoFile({ type: file.type, size: file.size });
    if (!preCheck.ok) {
      photoStatus.textContent = `❌ ${preCheck.reason}`;
      return;
    }
    photoStatus.textContent = '正在本机解析视频（不上传）…';
    const url = URL.createObjectURL(file);
    photoObjectUrls.push(url);
    const video = document.createElement('video');
    video.muted = true;
    video.preload = 'auto';
    video.src = url;
    photoVideoEl = video;
    try {
      await new Promise<void>((resolve, reject) => {
        video.onloadedmetadata = () => resolve();
        video.onerror = () => reject(new Error('metadata'));
      });
    } catch {
      photoStatus.textContent = '❌ 视频元数据读取失败，请换一个视频';
      return;
    }
    const durationCheck = validateVideoFile({ type: file.type, size: file.size }, video.duration);
    if (!durationCheck.ok) {
      photoStatus.textContent = `❌ ${durationCheck.reason}`;
      return;
    }
    // 逐秒取样，拉普拉斯方差取最清晰帧（规格 §2.4 P1）。
    let best: { score: number; pixels: RasterPixels | null; t: number } = { score: -1, pixels: null, t: 0 };
    let sampled = 0;
    const total = Math.max(1, Math.floor(Math.min(video.duration, VIDEO_MAX_SECONDS)));
    for (let t = 0; t < total; t += 1) {
      await seekVideo(video, Math.min(t, Math.max(0, video.duration - 0.05)));
      const pixels = rasterFromSource(video, video.videoWidth, video.videoHeight);
      const score = sharpnessScore(pixels);
      sampled += 1;
      if (score > best.score) best = { score, pixels, t };
    }
    const frameCheck = validateFrameSharpness(best.score, sampled);
    if (!frameCheck.ok || !best.pixels) {
      photoStatus.textContent = `❌ ${frameCheck.ok ? '未能取出有效帧' : frameCheck.reason}`;
      return;
    }
    photoStatus.textContent = `已选取最清晰帧 @${best.t}s，正在本机估算…`;
    const result = estimateAvatarFromPhoto(best.pixels, PHOTO_NAME);
    if (!result.ok) {
      photoStatus.textContent = `❌ ${result.reason}（最佳帧 @${best.t}s）`;
      return;
    }
    showPhotoEstimate(result.config, result.confidence, result.estimates);
  }

  function savePhotoAvatar(): void {
    if (!photoPreviewConfig) return;
    const created = avatarStore.createAvatar(photoPreviewConfig, PHOTO_NAME);
    if (!created) {
      showToast(`形象数量已达上限（${AVATAR_LIMIT} 条），请先删除其他形象`, 'warning');
      return;
    }
    avatarEditId = created.id;
    bike.setRiderAvatar?.(created);
    releasePhotoResources(); // 原始像素即弃：确认保存后只保留派生参数
    photoConfirm.hidden = true;
    photoModal.hidden = true;
    mountActiveBike();
    renderAvatarPanel();
    showToast(`照片估算形象「${created.name}」已存入形象库（仅存派生参数）`, 'success');
  }

  function cancelPhotoEstimate(): void {
    releasePhotoResources();
    restoreRiderAvatar();
    photoConfirm.hidden = true;
    photoStatus.textContent = '已放弃本次估算，原始像素已释放。';
  }

  /* ===== 需求8 可选增强：本机 ComfyUI 拟人化立绘（只发文字参数，不发照片字节） ===== */
  const COMFYUI_BASE = 'http://127.0.0.1:8188';
  const COMFYUI_CKPT = 'animagine-xl-3.1.safetensors';
  const COMFYUI_TIMEOUT_MS = 480_000; // 本机实测约 438s/张，留余量
  const portraitButton = root.querySelector<HTMLButtonElement>('[data-action="avatar-portrait"]');
  const portraitHint = query('[data-portrait-hint]');
  const portraitImage = root.querySelector<HTMLImageElement>('[data-portrait-image]');
  let portraitAbort: AbortController | null = null;
  let portraitElapsedTimer = 0;
  let portraitImageUrl: string | null = null;

  async function checkComfyUI(): Promise<boolean> {
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 2500);
      const res = await fetch(`${COMFYUI_BASE}/queue`, { signal: controller.signal });
      window.clearTimeout(timeout);
      return res.ok;
    } catch {
      return false;
    }
  }

  async function refreshPortraitAvailability(): Promise<void> {
    const ok = await checkComfyUI();
    if (portraitButton) {
      portraitButton.disabled = !ok;
      portraitButton.textContent = ok ? '生成拟人化立绘' : 'ComfyUI 未运行';
    }
    portraitHint.textContent = ok
      ? '仅发送文字参数到本机 ComfyUI（127.0.0.1:8188），不会发送照片字节'
      : '未检测到本机 ComfyUI（127.0.0.1:8188）；若已运行仍提示，多为 ComfyUI 未放开浏览器跨域访问（--enable-cors-header），放开后重新进入本页';
  }

  const PORTRAIT_HAIR_LABELS: Record<HairStyle, string> = {
    buzz: 'buzz cut hair',
    short: 'short hair',
    quiff: 'quiff hairstyle',
    ponytail: 'ponytail',
    bun: 'hair bun',
    bob: 'bob cut hair',
    curly: 'curly hair',
    'helmet-hidden': 'hair hidden under helmet',
  };
  const PORTRAIT_HELMET_LABELS: Record<HelmetStyle, string> = {
    none: 'no helmet, bare head',
    aero: 'aero cycling helmet',
    road: 'road cycling helmet',
    mtb: 'mountain bike helmet',
    classic: 'classic leather cycling helmet',
  };
  const PORTRAIT_SKIN_LABELS = ['fair skin', 'light skin', 'light warm skin', 'warm tan skin', 'medium tan skin', 'tan skin', 'medium brown skin', 'brown skin', 'deep brown skin', 'dark brown skin'];

  function buildPortraitPrompt(config: AvatarConfig): string {
    const jersey = config.gear.jersey;
    const primary = jersey.usePaintLink ? currentState.paint.primary : jersey.primaryOverride ?? currentState.paint.primary;
    const skinIndex = SKIN_TONES.indexOf(config.head.skinTone);
    const skinLabel = PORTRAIT_SKIN_LABELS[skinIndex >= 0 ? skinIndex : 2];
    return [
      'masterpiece, best quality, anime style, solo,',
      '1girl, cyclist, full body, standing with road bicycle, white background,',
      PORTRAIT_HAIR_LABELS[config.head.hairStyle] ?? 'short hair',
      `${skinLabel}`,
      `wearing ${PORTRAIT_HELMET_LABELS[config.gear.helmet] ?? 'road cycling helmet'}`,
      `cycling jersey with ${primary} as main color`,
    ].join(' ');
  }

  function buildComfyWorkflow(prompt: string): Record<string, unknown> {
    return {
      '1': { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: COMFYUI_CKPT } },
      '2': { class_type: 'CLIPTextEncode', inputs: { text: prompt, clip: ['1', 1] } },
      '3': { class_type: 'CLIPTextEncode', inputs: { text: 'worst quality, low quality, bad anatomy, watermark, text', clip: ['1', 1] } },
      '4': {
        class_type: 'KSampler',
        inputs: {
          seed: Math.floor(Math.random() * 1_000_000_000),
          steps: 28,
          cfg: 7,
          sampler_name: 'euler',
          scheduler: 'normal',
          denoise: 1,
          model: ['1', 0],
          positive: ['2', 0],
          negative: ['3', 0],
          latent_image: ['5', 0],
        },
      },
      '5': { class_type: 'EmptyLatentImage', inputs: { width: 1024, height: 1024, batch_size: 1 } },
      '6': { class_type: 'VAEDecode', inputs: { samples: ['4', 0], vae: ['1', 2] } },
      '7': { class_type: 'SaveImage', inputs: { filename_prefix: 'logan_avatar', images: ['6', 0] } },
    };
  }

  function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }

  async function generatePortrait(): Promise<void> {
    const record = avatarStore.getAvatars().find((item) => item.id === avatarEditId);
    if (!record || portraitAbort) return;
    portraitAbort = new AbortController();
    const startedAt = Date.now();
    if (portraitButton) portraitButton.textContent = '生成中 0s · 点击取消';
    portraitElapsedTimer = window.setInterval(() => {
      if (portraitButton) portraitButton.textContent = `生成中 ${Math.round((Date.now() - startedAt) / 1000)}s · 点击取消`;
    }, 1000);
    try {
      const res = await fetch(`${COMFYUI_BASE}/prompt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: buildComfyWorkflow(buildPortraitPrompt(record)) }),
        signal: portraitAbort.signal,
      });
      if (!res.ok) throw new Error(`ComfyUI /prompt HTTP ${res.status}`);
      const data = await res.json() as { prompt_id?: string };
      if (!data.prompt_id) throw new Error('ComfyUI 未返回 prompt_id');
      const promptId = data.prompt_id;
      const deadline = Date.now() + COMFYUI_TIMEOUT_MS;
      let filename: string | null = null;
      let subfolder = '';
      while (Date.now() < deadline) {
        if (portraitAbort.signal.aborted) throw new DOMException('aborted', 'AbortError');
        await sleep(2000);
        let outputs: Record<string, { images?: Array<{ filename: string; subfolder: string; type: string }> }> | undefined;
        try {
          const hist = await fetch(`${COMFYUI_BASE}/history/${promptId}`, { signal: portraitAbort.signal });
          if (hist.ok) {
            const histData = await hist.json() as Record<string, { outputs?: typeof outputs }>;
            outputs = histData[promptId]?.outputs;
          }
        } catch (err) {
          if ((err as Error).name === 'AbortError') throw err;
          continue; // 单次轮询失败不中断，继续等待
        }
        if (!outputs) continue;
        for (const nodeOutput of Object.values(outputs)) {
          const image = nodeOutput.images?.find((item) => item.type === 'output');
          if (image) {
            filename = image.filename;
            subfolder = image.subfolder ?? '';
            break;
          }
        }
        if (filename) break;
      }
      if (!filename) throw new Error(`生成超时（>${Math.round(COMFYUI_TIMEOUT_MS / 1000)}s），已中止`);
      const view = await fetch(`${COMFYUI_BASE}/view?filename=${encodeURIComponent(filename)}&subfolder=${encodeURIComponent(subfolder)}&type=output`, { signal: portraitAbort.signal });
      if (!view.ok) throw new Error(`ComfyUI /view HTTP ${view.status}`);
      const blob = await view.blob();
      if (portraitImageUrl) URL.revokeObjectURL(portraitImageUrl);
      portraitImageUrl = URL.createObjectURL(blob);
      if (portraitImage) {
        portraitImage.src = portraitImageUrl;
        portraitImage.hidden = false;
      }
      showToast('拟人化立绘已生成（仅存于页面内存，刷新即释放）', 'success');
    } catch (err) {
      if ((err as Error).name === 'AbortError') showToast('已取消立绘生成', 'info');
      else showToast(`立绘生成失败：${(err as Error).message}`, 'warning');
    } finally {
      window.clearInterval(portraitElapsedTimer);
      portraitAbort = null;
      if (portraitButton) portraitButton.textContent = '生成拟人化立绘';
    }
  }

  async function onPortraitButtonClick(): Promise<void> {
    if (portraitAbort) {
      portraitAbort.abort(); // 生成中再次点击 = 取消
      return;
    }
    const ok = await checkComfyUI();
    if (!ok) {
      if (portraitButton) {
        portraitButton.disabled = true;
        portraitButton.textContent = 'ComfyUI 未运行';
      }
      showToast('ComfyUI 未运行，无法生成立绘', 'warning');
      return;
    }
    void generatePortrait();
  }

  /* ===== 需求7：骑行视点档案 + 视点偏好（RiderProfile） ===== */
  const riderStore = createRiderStore();
  let riderEditId: string | null = riderStore.getCurrentId();

  const AVATAR_ENUM_OPTIONS: Record<string, { values: readonly string[]; labels: Record<string, string> }> = {
    'head.faceShape': {
      values: FACE_SHAPES,
      labels: { oval: '鹅蛋', round: '圆脸', square: '方脸', heart: '心形', long: '长脸', diamond: '菱形' },
    },
    'head.hairStyle': {
      values: HAIR_STYLES,
      labels: { buzz: '寸头', short: '短发', quiff: '背头', ponytail: '马尾', bun: '丸子', bob: '波波头', curly: '卷发', 'helmet-hidden': '头盔内' },
    },
    'gear.helmet': {
      values: HELMET_STYLES,
      labels: { none: '不戴头盔', aero: '气动盔', road: '公路盔', mtb: '山地盔', classic: '复古盔' },
    },
    'gear.jersey.style': {
      values: JERSEY_STYLES,
      labels: { club: 'club 版', race: '竞赛版', thermal: '保暖版' },
    },
    'gear.gloves': {
      values: GLOVE_STYLES,
      labels: { none: '不戴手套', short: '半指手套', full: '全指手套' },
    },
    'gear.shoes': {
      values: SHOE_STYLES,
      labels: { road: '公路锁鞋', mtb: '山地锁鞋', casual: '通勤鞋' },
    },
  };

  function getAvatarValue(record: AvatarRecord, path: string): string | number | boolean | undefined {
    let node: unknown = record;
    for (const key of path.split('.')) {
      if (!node || typeof node !== 'object') return undefined;
      node = (node as Record<string, unknown>)[key];
    }
    return node as string | number | boolean | undefined;
  }

  function setAvatarValue(path: string, value: string | number | boolean): void {
    if (!avatarEditId) return;
    const record = avatarStore.getAvatars().find((item) => item.id === avatarEditId);
    if (!record) return;
    const next = JSON.parse(JSON.stringify({
      name: record.name,
      body: record.body,
      head: record.head,
      gear: record.gear,
    })) as AvatarConfig;
    const keys = path.split('.');
    let node = next as unknown as Record<string, unknown>;
    for (let i = 0; i < keys.length - 1; i += 1) node = node[keys[i]] as Record<string, unknown>;
    node[keys[keys.length - 1]] = value;
    avatarStore.updateAvatar(avatarEditId, next);
  }

  function renderAvatarRange(input: HTMLInputElement): void {
    const min = Number(input.min);
    const max = Number(input.max);
    const span = max - min || 1;
    const fill = ((Number(input.value) - min) / span) * 100;
    input.style.setProperty('--lb-fill', `${Math.max(0, Math.min(100, fill))}%`);
    const output = input.closest('.range-control')?.querySelector('output');
    if (output) {
      const scale = Number(input.dataset.avatarScale ?? '1') || 1;
      const value = Number(input.value) * scale;
      const unit = input.dataset.avatarUnit ?? '';
      output.textContent = unit ? `${Number.isInteger(value) ? value : value.toFixed(2)}${unit}` : String(Math.round(value * 100) / 100);
    }
  }

  function renderAvatarPanel(): void {
    const avatars = avatarStore.getAvatars();
    if (!avatarEditId || !avatars.some((item) => item.id === avatarEditId)) {
      avatarEditId = avatarStore.getActiveAvatarId() ?? avatars[0]?.id ?? null;
    }
    setText('[data-avatar-count]', `${avatars.length} / ${AVATAR_LIMIT} 个形象`);
    const helmetLabels = AVATAR_ENUM_OPTIONS['gear.helmet'].labels;
    query<HTMLElement>('[data-avatar-list]').innerHTML = avatars.map((item) => `
      <div class="avatar-row${item.id === avatarEditId ? ' is-selected' : ''}">
        <div class="avatar-row-main">
          <strong>${escapeHtml(item.name)}${item.isDefault ? '<em class="avatar-badge">默认</em>' : ''}</strong>
          <small>身高 ${Math.round(item.body.heightCm)}cm · ${escapeHtml(helmetLabels[item.gear.helmet] ?? item.gear.helmet)}</small>
        </div>
        <div class="avatar-row-actions">
          <button type="button" class="text-button" data-action="avatar-load" data-avatar-id="${escapeHtml(item.id)}">载入</button>
          <button type="button" class="text-button" data-action="avatar-rename" data-avatar-id="${escapeHtml(item.id)}">重命名</button>
          ${item.isDefault ? '' : `<button type="button" class="text-button avatar-danger" data-action="avatar-delete" data-avatar-id="${escapeHtml(item.id)}">删除</button>`}
        </div>
      </div>
    `).join('');
    const record = avatars.find((item) => item.id === avatarEditId);
    if (!record) return;
    const nameInput = query<HTMLInputElement>('[data-avatar-name]');
    if (nameInput.value !== record.name) nameInput.value = record.name;
    root.querySelectorAll<HTMLElement>('[data-avatar-enums]').forEach((group) => {
      const key = group.dataset.avatarEnums ?? '';
      const option = AVATAR_ENUM_OPTIONS[key];
      if (!option) return;
      const value = getAvatarValue(record, key);
      group.innerHTML = option.values.map((id) => `
        <button type="button" data-avatar-enum="${key}" data-avatar-value="${escapeHtml(id)}" class="${id === value ? 'is-selected' : ''}" aria-pressed="${id === value}">${escapeHtml(option.labels[id] ?? id)}</button>
      `).join('');
    });
    root.querySelectorAll<HTMLElement>('[data-avatar-swatches]').forEach((group) => {
      const path = group.dataset.avatarSwatches ?? '';
      const palette = path === 'head.skinTone' ? SKIN_TONES : HAIR_COLORS;
      const value = getAvatarValue(record, path);
      group.innerHTML = palette.map((hex) => `
        <button type="button" class="color-swatch${hex === value ? ' is-selected' : ''}" style="--swatch:${hex}" data-avatar-color="${path}" data-avatar-hex-value="${hex}" aria-label="${hex}" aria-pressed="${hex === value}"></button>
      `).join('');
    });
    root.querySelectorAll<HTMLInputElement>('[data-avatar-range]').forEach((input) => {
      const path = input.dataset.avatarRange ?? '';
      const scale = Number(input.dataset.avatarScale ?? '1') || 1;
      const raw = Number(getAvatarValue(record, path) ?? 0) / scale;
      input.value = String(Math.round(raw * 100) / 100);
      renderAvatarRange(input);
    });
    const primaryInput = root.querySelector<HTMLInputElement>('[data-avatar-hex="gear.jersey.primaryOverride"]');
    const secondaryInput = root.querySelector<HTMLInputElement>('[data-avatar-hex="gear.jersey.secondaryOverride"]');
    if (primaryInput) primaryInput.value = (record.gear.jersey.primaryOverride ?? '').toUpperCase();
    if (secondaryInput) secondaryInput.value = (record.gear.jersey.secondaryOverride ?? '').toUpperCase();
    root.querySelector<HTMLElement>('[data-avatar-overrides]')?.classList.toggle('is-disabled', record.gear.jersey.usePaintLink === true);
  }

  function loadAvatar(id: string): void {
    const record = avatarStore.getAvatars().find((item) => item.id === id);
    if (!record) return;
    avatarEditId = id;
    avatarStore.setActiveAvatar(id);
    bike.setRiderAvatar?.(record);
    renderAvatarPanel();
    showToast(`已载入形象「${record.name}」，骑手已换装`, 'success');
  }

  function renameAvatar(id: string): void {
    const record = avatarStore.getAvatars().find((item) => item.id === id);
    if (!record) return;
    const name = window.prompt('新的形象名称（最多 24 字）', record.name)?.trim().slice(0, AVATAR_NAME_MAX);
    if (!name || name === record.name) return;
    avatarStore.updateAvatar(id, { name });
    renderAvatarPanel();
    showToast(`形象已重命名为「${name}」`, 'success');
  }

  function deleteAvatar(id: string): void {
    const record = avatarStore.getAvatars().find((item) => item.id === id);
    if (!record) return;
    if (!avatarStore.deleteAvatar(id)) {
      showToast('默认形象不可删除，请先删除其他形象', 'warning');
      return;
    }
    if (avatarEditId === id) avatarEditId = avatarStore.getActiveAvatarId() ?? avatarStore.getAvatars()[0]?.id ?? null;
    renderAvatarPanel();
    showToast(`形象「${record.name}」已删除`, 'info');
  }

  /* ===== 需求7：骑行视点档案管理（载入 / 删除 / 重命名 / 偏好编辑） ===== */
  function applyRiderPrefsToBike(): void {
    const rider = riderStore.getCurrent();
    if (!rider) return;
    bike.setRiderPrefs?.({ handedness: rider.handedness, posture: rider.posture, defaultCamera: rider.cameraDefault });
    if (riding) {
      const index = RIDER_CAMERA_MODES.indexOf(rider.cameraDefault);
      if (index >= 0 && index !== rideCamIndex) {
        rideCamIndex = index;
        bike.setRideCameraMode?.(rider.cameraDefault);
      }
    }
  }

  function cycleRideCamera(): void {
    rideCamIndex = (rideCamIndex + 1) % RIDER_CAMERA_MODES.length;
    bike.setRideCameraMode?.(RIDER_CAMERA_MODES[rideCamIndex] as RideCameraMode);
  }

  function renderRideCameraHud(cameraIndex: number): void {
    const mode = RIDER_CAMERA_MODES[Math.min(RIDER_CAMERA_MODES.length - 1, Math.max(0, cameraIndex))] ?? 'follow';
    const button = root.querySelector<HTMLButtonElement>('[data-action="ride-camera"]');
    if (button) button.textContent = `👁 视角：${RIDE_CAMERA_LABELS[mode]}`;
    const hud = root.querySelector<HTMLElement>('[data-ride-hud]');
    if (hud) hud.toggleAttribute('data-hud-minimal', mode === 'firstPerson');
  }

  function renderRiderPanel(): void {
    const riders = riderStore.getRiders();
    if (!riderEditId || !riders.some((item) => item.id === riderEditId)) {
      riderEditId = riderStore.getCurrentId() ?? riders[0]?.id ?? null;
    }
    const currentId = riderStore.getCurrentId();
    setText('[data-rider-count]', `${riders.length} / ${RIDER_LIMIT} 个档案`);
    query<HTMLElement>('[data-rider-list]').innerHTML = riders
      .map((item) => {
        const cameraLabel = RIDE_CAMERA_LABELS[item.cameraDefault];
        const handLabel = item.handedness === 'left' ? '左手' : '右手';
        const postureLabel = item.posture === 'auto' ? '自动姿态' : item.posture === 'hoods' ? '握上把' : '握下把';
        return `
          <div class="avatar-row${item.id === riderEditId ? ' is-selected' : ''}">
            <div class="avatar-row-main">
              <strong>${escapeHtml(item.name)}${item.isDefault ? '<em class="avatar-badge">默认</em>' : ''}${item.id === currentId ? '<em class="avatar-badge">当前</em>' : ''}</strong>
              <small>${cameraLabel} · ${handLabel} · ${postureLabel}</small>
            </div>
            <div class="avatar-row-actions">
              <button type="button" class="text-button" data-action="rider-load" data-rider-id="${escapeHtml(item.id)}">载入</button>
              <button type="button" class="text-button" data-action="rider-rename" data-rider-id="${escapeHtml(item.id)}">重命名</button>
              ${riders.length > 1 ? `<button type="button" class="text-button avatar-danger" data-action="rider-delete" data-rider-id="${escapeHtml(item.id)}">删除</button>` : ''}
            </div>
          </div>
        `;
      })
      .join('');
    const record = riders.find((item) => item.id === riderEditId);
    setText('[data-rider-prefs-name]', record ? `正在编辑：${record.name}` : '—');
    root.querySelectorAll<HTMLElement>('[data-rider-enums]').forEach((group) => {
      const key = group.dataset.riderEnums ?? '';
      const option = RIDER_ENUM_OPTIONS[key];
      if (!option || !record) {
        group.innerHTML = '';
        return;
      }
      const value = (record as unknown as Record<string, string>)[key] ?? '';
      group.innerHTML = option.values
        .map((id) => `<button type="button" data-rider-enum="${escapeHtml(key)}" data-rider-value="${escapeHtml(id)}" class="${id === value ? 'is-selected' : ''}" aria-pressed="${String(id === value)}">${escapeHtml(option.labels[id] ?? id)}</button>`)
        .join('');
    });
  }

  function loadRider(id: string): void {
    const record = riderStore.getRiders().find((item) => item.id === id);
    if (!record) return;
    riderEditId = id;
    riderStore.setCurrentId(id);
    applyRiderPrefsToBike();
    renderRiderPanel();
    showToast(`已载入骑手档案「${record.name}」，视点偏好已生效`, 'success');
  }

  function renameRider(id: string): void {
    const record = riderStore.getRiders().find((item) => item.id === id);
    if (!record) return;
    const name = window.prompt('新的骑手名称（最多 16 字）', record.name)?.trim().slice(0, RIDER_NAME_MAX);
    if (!name || name === record.name) return;
    riderStore.updateRider(id, { name });
    renderRiderPanel();
    showToast(`骑手档案已重命名为「${name}」`, 'success');
  }

  function deleteRider(id: string): void {
    const record = riderStore.getRiders().find((item) => item.id === id);
    if (!record) return;
    if (riderStore.getRiders().length <= 1) {
      showToast('至少保留 1 个骑手档案', 'warning');
      return;
    }
    if (!window.confirm(`删除骑手档案「${record.name}」？该操作不可撤销。`)) return;
    riderStore.deleteRider(id);
    if (riderEditId === id) riderEditId = riderStore.getCurrentId() ?? riderStore.getRiders()[0]?.id ?? null;
    applyRiderPrefsToBike();
    renderRiderPanel();
    showToast(`骑手档案「${record.name}」已删除`, 'info');
  }

  function createRiderProfile(): void {
    const created = riderStore.createRider('新骑手');
    if (!created) {
      showToast(`骑手档案已达上限（${RIDER_LIMIT} 条），请先删除其他档案`, 'warning');
      return;
    }
    riderEditId = created.id;
    renderRiderPanel();
    showToast('已新建骑手档案，点「载入」使其生效', 'success');
  }

  function mountActiveBike(): void {
    const stage = root.querySelector<HTMLElement>(`[data-page="${currentView}"] [data-bike-stage]`);
    if (!stage) return;
    bike.mount(stage);
    bike.setViewMode(currentView === 'workshop' ? viewMode : 'full');
    bike.setAutoRotate(autoRotate);
    bike.update(store.getState());
    requestAnimationFrame(() => {
      if (!stage.closest('[hidden]')) bike.resize();
    });
  }

  function switchView(view: AppView): void {
    const previousView = currentView;
    if (view === 'fitting' && currentView !== 'fitting') captureFittingBaseline();
    if (previousView === 'hud' && view !== 'hud') stopRide();
    currentView = view;
    root.querySelectorAll<HTMLElement>('[data-page]').forEach((page) => {
      const active = page.dataset.page === view;
      page.hidden = !active;
      page.classList.toggle('is-active', active);
    });
    root.querySelectorAll<HTMLElement>('[data-view]').forEach((button) => {
      const active = button.dataset.view === view;
      button.setAttribute('aria-selected', String(active));
      button.classList.toggle('is-selected', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    root.querySelectorAll<HTMLElement>('[data-save-button]').forEach((button) => {
      if (button.closest('[data-page]')?.getAttribute('data-page') === view) button.dataset.action = 'save-build';
      else delete button.dataset.action;
    });
    const summarySlot = view === 'fitting'
      ? query('[data-fitting-summary-slot]')
      : query('[data-workshop-summary-slot]');
    summarySlot.append(sharedSummary);
    sharedSummary.hidden = view === 'paint' || view === 'hud' || view === 'avatar';
    document.title = `LOGAN CYCLING CLUB · ${view === 'workshop' ? '装车工坊' : view === 'paint' ? '涂装工坊' : view === 'fitting' ? '赛道内改装' : view === 'avatar' ? '角色管理' : '骑行 HUD'}`;
    mountActiveBike();
    if (view === 'hud') startRide();
    if (view === 'avatar') {
      renderAvatarPanel();
      void refreshPortraitAvailability();
    }
    renderState(store.getState());
  }

  function saveBuild(button: HTMLElement): void {
    const page = button.closest('[data-page]') ?? root;
    const input = page.querySelector<HTMLInputElement>('[data-build-name]');
    const name = input?.value.trim() || `${summary.frame.name} 定制方案`;
    const saved = store.saveBuild(name);
    if (input) input.value = '';
    renderSavedBuilds();
    showToast(`方案「${saved.name}」已保存到本地车库`, 'success');
  }

  function takeSnapshot(): void {
    try {
      const image = bike.snapshot();
      if (!image) throw new Error('empty snapshot');
      const link = document.createElement('a');
      link.href = image;
      link.download = `LOGAN-${summary.frame.id}-${Date.now()}.png`;
      root.append(link);
      link.click();
      link.remove();
      showToast('摄影完成，PNG 已开始下载', 'success');
    } catch {
      showToast('暂时无法生成摄影图片，请稍后重试', 'warning');
    }
  }

  async function shareBuildLink(): Promise<void> {
    const url = `${location.origin}${location.pathname}${buildShareHash(store.getState(), avatarStore.getActiveAvatar())}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const holder = document.createElement('textarea');
        holder.value = url;
        holder.style.position = 'fixed';
        holder.style.opacity = '0';
        document.body.append(holder);
        holder.select();
        document.execCommand('copy');
        holder.remove();
      }
      showToast('分享链接已复制，含整车方案与当前骑手形象', 'success');
    } catch {
      showToast('复制失败，请从地址栏手动复制当前链接', 'warning');
    }
  }

  function applySharedFromHash(): void {
    if (!location.hash.startsWith(SHARE_HASH_PREFIX)) return;
    const parsed = parseShareHash(location.hash);
    if (!parsed.bike) {
      showToast('分享链接格式无效，已忽略', 'warning');
      return;
    }
    store.setFrame(parsed.bike.frameId);
    store.setGroupSet(parsed.bike.groupsetId);
    store.setWheel('front', parsed.bike.frontWheelId);
    store.setWheel('rear', parsed.bike.rearWheelId);
    store.setPaint(parsed.bike.paint);
    if (parsed.avatar) {
      bike.setRiderAvatar?.(parsed.avatar);
      const token = encodeAvatarConfig(parsed.avatar);
      const existing = avatarStore.getAvatars().find((item) => encodeAvatarConfig(item) === token);
      if (existing) avatarStore.setActiveAvatar(existing.id);
      else avatarStore.createAvatar(parsed.avatar, '分享形象');
      showToast('已载入朋友分享的装车方案与骑手形象', 'success');
    } else {
      showToast('已载入朋友分享的装车方案', 'success');
    }
  }

  const SVG_NS = 'http://www.w3.org/2000/svg';
  function gaugePoint(r: number, deg: number): [number, number] {
    const a = (deg * Math.PI) / 180;
    return [116 + r * Math.sin(a), 92 - r * Math.cos(a)];
  }
  function gaugeTheta(v: number): number {
    return -120 + (Math.min(120, Math.max(0, v)) / 120) * 240;
  }
  function gaugeArc(r: number, d1: number, d2: number): string {
    const p1 = gaugePoint(r, d1);
    const p2 = gaugePoint(r, d2);
    return `M ${p1[0].toFixed(2)} ${p1[1].toFixed(2)} A ${r} ${r} 0 ${(d2 - d1) > 180 ? 1 : 0} 1 ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
  }
  function buildGauge(): void {
    const ticks = query('[data-ride-ticks]');
    ticks.replaceChildren();
    for (let v = 0; v <= 120; v += 5) {
      const big = v % 20 === 0;
      const theta = gaugeTheta(v);
      const a = gaugePoint(big ? 66 : 70, theta);
      const b = gaugePoint(big ? 76 : 74, theta);
      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('x1', String(a[0]));
      line.setAttribute('y1', String(a[1]));
      line.setAttribute('x2', String(b[0]));
      line.setAttribute('y2', String(b[1]));
      line.setAttribute('stroke', big ? '#fff' : 'rgba(255,255,255,.38)');
      line.setAttribute('stroke-width', big ? '2.4' : '1.4');
      ticks.append(line);
      if (big) {
        const p = gaugePoint(50, theta);
        const text = document.createElementNS(SVG_NS, 'text');
        text.setAttribute('x', String(p[0]));
        text.setAttribute('y', String(p[1]));
        text.setAttribute('text-anchor', 'middle');
        text.setAttribute('dominant-baseline', 'central');
        text.setAttribute('fill', 'rgba(255,255,255,.72)');
        text.setAttribute('font-size', '10');
        text.textContent = String(v);
        ticks.append(text);
      }
    }
    query('[data-ride-base]').setAttribute('d', gaugeArc(80, -120, 120));
    gaugeSet(0);
  }
  function gaugeSet(v: number): void {
    query('[data-ride-arc]').setAttribute('d', gaugeArc(80, -120, gaugeTheta(v)));
    const np = gaugePoint(62, gaugeTheta(v));
    const needle = query('[data-ride-needle]');
    needle.setAttribute('x1', '116');
    needle.setAttribute('y1', '92');
    needle.setAttribute('x2', String(np[0]));
    needle.setAttribute('y2', String(np[1]));
  }
  function formatRideTime(t: number): string {
    const m = Math.floor(t / 60);
    const s = t % 60;
    return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
  }
  function updateHud(t: RideTelemetry): void {
    setText('[data-ride-rank]', t.rank);
    setText('[data-ride-riders]', t.riders);
    setText('[data-ride-time]', formatRideTime(t.time));
    setText('[data-ride-gap]', `${t.gap.toFixed(1)}s`);
    setText('[data-ride-draft]', t.drafting ? '领骑破风' : '跟风保存');
    setText('[data-ride-cadence]', t.cadence);
    setText('[data-ride-state]', t.state);
    setText('[data-ride-power]', `${t.power} W`);
    setText('[data-ride-grade]', `${t.grade}%`);
    setText('[data-testid="ride-speed"]', Math.round(t.speed));
    setText('[data-ride-energy]', `${Math.round(t.energy)}%`);
    query<HTMLElement>('[data-ride-energy-bar]').style.width = `${t.energy}%`;
    setText('[data-ride-hr]', `${t.hr} bpm`);
    setText('[data-ride-dist]', `${t.dist.toFixed(1)} km`);
    const clock = 14 * 60 + 32 + Math.floor(t.time);
    setText('[data-ride-clock]', `${String(Math.floor(clock / 60) % 24).padStart(2, '0')}:${String(clock % 60).padStart(2, '0')}`);
    setText('[data-ride-wind]', Math.max(0.2, WEATHER_ENV[weather].wind + Math.sin(t.time * 0.9) * 0.6).toFixed(1));
    gaugeSet(t.speed);
    renderRideCameraHud(t.camera);
    const prog = (t.time * 0.02) % 1;
    query('[data-ride-arrow]').setAttribute(
      'transform',
      `translate(${(150 - prog * 90).toFixed(1)},${(44 + prog * 58).toFixed(1)}) rotate(${(38 + prog * 90).toFixed(1)})`,
    );
  }
  function rideLoop(now: number): void {
    if (!riding) return;
    rideRaf = requestAnimationFrame(rideLoop);
    const dt = Math.min(0.08, (now - rideLast) / 1000);
    rideLast = now;
    updateHud(bike.rideTick(dt, rideKeys));
  }
  function renderRideToggle(): void {
    const button = query<HTMLButtonElement>('[data-action="start-ride"]');
    button.textContent = riding ? '结束试骑' : '开始试骑';
    button.setAttribute('aria-pressed', String(riding));
    button.classList.toggle('is-selected', riding);
  }
  function startRide(): void {
    if (riding) return;
    riding = true;
    rideKeys.throttle = false;
    rideKeys.brake = false;
    rideKeys.sway = false;
    bike.setRideWeather?.(weather);
    applyHudEnv();
    const activeAvatar = avatarStore.getActiveAvatar();
    if (activeAvatar) bike.setRiderAvatar?.(activeAvatar);
    applyRiderPrefsToBike();
    bike.setRideMode(true);
    const activeRider = riderStore.getCurrent();
    if (activeRider) {
      const cameraIndex = RIDER_CAMERA_MODES.indexOf(activeRider.cameraDefault);
      if (cameraIndex > 0) {
        rideCamIndex = cameraIndex;
        bike.setRideCameraMode?.(activeRider.cameraDefault);
      }
    }
    rideLast = performance.now();
    rideRaf = requestAnimationFrame(rideLoop);
    renderRideToggle();
  }
  function stopRide(): void {
    if (!riding) return;
    riding = false;
    cancelAnimationFrame(rideRaf);
    stopRideRecording();
    rideKeys.throttle = false;
    rideKeys.brake = false;
    rideKeys.sway = false;
    bike.setRideMode(false);
    renderRideToggle();
  }

  function applyHudEnv(): void {
    const env = WEATHER_ENV[weather];
    setText('[data-ride-env-icon]', env.icon);
    setText('[data-ride-env-label]', env.label);
    setText('[data-ride-wind]', env.wind.toFixed(1));
  }

  root.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    const button = target.closest<HTMLButtonElement>('button');
    if (!button || button.disabled) return;

    if (button.dataset.riderEnum) {
      const key = button.dataset.riderEnum as 'cameraDefault' | 'handedness' | 'posture';
      const value = button.dataset.riderValue ?? '';
      const record = riderStore.getRiders().find((item) => item.id === riderEditId);
      if (record) {
        const updated = riderStore.updateRider(record.id, { [key]: value } as Partial<Pick<RiderProfile, 'cameraDefault' | 'handedness' | 'posture'>>);
        if (updated) {
          applyRiderPrefsToBike();
          renderRiderPanel();
          showToast(`视点偏好已保存：${RIDER_ENUM_OPTIONS[key]?.labels[value] ?? value}`, 'success');
        }
      }
      return;
    }

    if (button.dataset.view) {
      switchView(button.dataset.view as AppView);
      return;
    }
    if (button.dataset.frameId) {
      store.setFrame(button.dataset.frameId);
      return;
    }
    if (button.dataset.groupsetId) {
      store.setGroupSet(button.dataset.groupsetId);
      return;
    }
    if (button.dataset.wheelId) {
      const id = button.dataset.wheelId;
      const axle: Axle = button.dataset.axle === 'rear' ? 'rear' : 'front';
      if (button.closest('[data-fit-strip]') && fitCategory === 'wheels' && fitMode === 'all') {
        store.setWheel('front', id);
        store.setWheel('rear', id);
      } else {
        store.setWheel(axle, id);
      }
      return;
    }
    if (button.dataset.paintZone) {
      store.setPaint({ activeZone: button.dataset.paintZone as PaintZone });
      return;
    }
    if (button.dataset.color) {
      const color = normalizeHex(button.dataset.color);
      if (color) updateZoneColor(color);
      return;
    }
    if (button.dataset.material) {
      store.setPaint({ material: button.dataset.material as PaintMaterial });
      return;
    }
    if (button.dataset.finish) {
      store.setPaint({ finish: button.dataset.finish as PaintFinish });
      return;
    }
    if (button.dataset.split) {
      store.setPaint({ splitMode: button.dataset.split as SplitMode });
      return;
    }
    if (button.dataset.paintTab) {
      paintTab = button.dataset.paintTab as PaintTab;
      if (paintTab === 'logo') store.setPaint({ activeZone: 'logo' });
      renderPaintTabs();
      return;
    }
    if (button.dataset.fitMode) {
      fitMode = button.dataset.fitMode as FitMode;
      fitCategory = 'wheels';
      renderFittingStrip();
      renderState(store.getState());
      return;
    }
    if (button.dataset.fitCategory) {
      fitCategory = button.dataset.fitCategory as FitCategory;
      renderFittingStrip();
      renderState(store.getState());
      return;
    }
    if (button.dataset.weather) {
      weather = button.dataset.weather as Weather;
      query<HTMLElement>('[data-weather-scene]').dataset.weatherScene = weather;
      setPressed('[data-weather]', (item) => item.dataset.weather === weather);
      setText('[data-scene-label]', weather === 'sunny' ? '晴日' : weather === 'dusk' ? '黄昏' : '雨夜');
      bike.setRideWeather?.(weather);
      applyHudEnv();
      return;
    }
    if (button.dataset.loadBuild) {
      if (store.loadBuild(button.dataset.loadBuild)) {
        switchView('workshop');
        showToast('方案已载入，整车配置已同步', 'success');
      } else showToast('未找到该方案，可能已被删除', 'warning');
      return;
    }
    if (button.dataset.deleteBuild) {
      store.deleteBuild(button.dataset.deleteBuild);
      renderSavedBuilds();
      showToast('方案已从本地车库删除', 'info');
      return;
    }
    if (button.dataset.avatarEnum) {
      setAvatarValue(button.dataset.avatarEnum, button.dataset.avatarValue ?? '');
      renderAvatarPanel();
      return;
    }
    if (button.dataset.avatarColor) {
      const hex = normalizeAvatarHex(button.dataset.avatarHexValue ?? '', '');
      if (hex) setAvatarValue(button.dataset.avatarColor, hex);
      renderAvatarPanel();
      return;
    }

    switch (button.dataset.action) {
      case 'save-build':
        saveBuild(button);
        break;
      case 'reset-paint':
        store.resetPaint();
        showToast('涂装已重置为出厂设置', 'info');
        break;
      case 'swap-colors':
        store.swapPrimarySecondary();
        showToast('主色与副色已交换', 'info');
        break;
      case 'apply-preset': {
        const preset = PAINT_PRESETS.find((item) => item.id === button.dataset.presetId);
        if (!preset) break;
        store.setPaint(preset.paint);
        showToast(`已应用预设「${preset.name}」`, 'success');
        break;
      }
      case 'edit-logo':
        paintTab = 'color';
        renderPaintTabs();
        break;
      case 'open-wheels': {
        const axle = button.dataset.axle;
        const popover = query<HTMLElement>(`[data-wheel-popover="${axle}"]`);
        const willOpen = popover.hidden;
        closeWheelPickers();
        popover.hidden = !willOpen;
        button.setAttribute('aria-expanded', String(willOpen));
        button.closest('.wheel-picker-wrap')?.classList.toggle('is-open', willOpen);
        break;
      }
      case 'close-wheels':
        closeWheelPickers();
        break;
      case 'focus': {
        const part = button.dataset.focusPart as FocusPart;
        activeFocus = button.dataset.focusKey ?? '';
        bike.focus(part);
        bike.setViewMode('detail');
        setPressed('[data-action="view-mode"]', () => false);
        setPressed('[data-action="focus"]', (item) => item.dataset.focusKey === activeFocus);
        setText('[data-current-part]', `${button.textContent ?? ''} / ${summary.groupset.name}`);
        break;
      }
      case 'rider-focus': {
        // 摄影棚人物展示机位（需求7 §2.5，AC-V.1/V.2）：只切相机，不改查看模式与部件选中态。
        const part = button.dataset.focusPart as StudioFocusPart;
        bike.focusStudio?.(part);
        setPressed('[data-action="rider-focus"]', (item) => item.dataset.focusPart === button.dataset.focusPart);
        break;
      }
      case 'view-mode': {
        viewMode = button.dataset.mode === 'exploded' ? 'exploded' : 'full';
        bike.setViewMode(viewMode);
        activeFocus = '';
        setPressed('[data-action="focus"]', () => false);
        setPressed('[data-action="rider-focus"]', () => false);
        setPressed('[data-action="view-mode"]', (item) => item.dataset.mode === viewMode);
        setText('[data-current-part]', summary.groupset.name);
        break;
      }
      case 'auto-rotate':
        autoRotate = !autoRotate;
        bike.setAutoRotate(autoRotate);
        button.setAttribute('aria-pressed', String(autoRotate));
        button.classList.toggle('is-selected', autoRotate);
        button.textContent = autoRotate ? '停止旋转' : '自动旋转';
        break;
      case 'snapshot':
        takeSnapshot();
        break;
      case 'share-link':
        void shareBuildLink();
        break;
      case 'gear-demo':
        gearOpen = !gearOpen;
        renderGearStrip();
        break;
      case 'gear-prev':
        gear = gear <= 1 ? 12 : gear - 1;
        renderGearStrip();
        break;
      case 'gear-next':
        gear = gear >= 12 ? 1 : gear + 1;
        renderGearStrip();
        break;
      case 'fit-scroll': {
        const strip = query('[data-fit-strip]');
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        strip.scrollBy({ left: button.dataset.direction === 'previous' ? -360 : 360, behavior: reduceMotion ? 'auto' : 'smooth' });
        break;
      }
      case 'confirm-fit':
        captureFittingBaseline();
        renderState(store.getState());
        showToast('安装已确认，当前配置已保留', 'success');
        break;
      case 'cancel-fit':
        cancelFitting();
        break;
      case 'return-workshop':
        switchView('workshop');
        break;
      case 'start-ride':
        if (riding) stopRide();
        else startRide();
        break;
      case 'ride-record':
        if (rideRecorder) stopRideRecording();
        else startRideRecording();
        break;
      case 'ride-camera':
        cycleRideCamera();
        break;
      case 'rider-load':
        loadRider(button.dataset.riderId ?? '');
        break;
      case 'rider-rename':
        renameRider(button.dataset.riderId ?? '');
        break;
      case 'rider-delete':
        deleteRider(button.dataset.riderId ?? '');
        break;
      case 'rider-create':
        createRiderProfile();
        break;
      case 'avatar-load':
        loadAvatar(button.dataset.avatarId ?? '');
        break;
      case 'avatar-rename':
        renameAvatar(button.dataset.avatarId ?? '');
        break;
      case 'avatar-delete':
        deleteAvatar(button.dataset.avatarId ?? '');
        break;
      case 'avatar-create': {
        const created = avatarStore.createAvatar(makeAvatarConfig('新形象'), '新形象');
        if (!created) {
          showToast(`形象数量已达上限（${AVATAR_LIMIT} 条），请先删除其他形象`, 'warning');
          break;
        }
        avatarEditId = created.id;
        renderAvatarPanel();
        showToast('已新建形象，编辑后点「应用当前形象到骑手」', 'success');
        break;
      }
      case 'avatar-apply': {
        const record = avatarStore.getAvatars().find((item) => item.id === avatarEditId);
        if (!record) break;
        avatarStore.setActiveAvatar(record.id);
        bike.setRiderAvatar?.(record);
        showToast(`形象「${record.name}」已应用到骑手`, 'success');
        break;
      }
      case 'avatar-photo':
        openPhotoModal();
        break;
      case 'photo-close':
        closePhotoModal();
        break;
      case 'photo-cancel':
        cancelPhotoEstimate();
        break;
      case 'photo-save':
        savePhotoAvatar();
        break;
      case 'avatar-portrait':
        void onPortraitButtonClick();
        break;
      }
  });

  root.addEventListener('input', (event) => {
    const input = event.target as HTMLInputElement;
    if (input.matches('[data-paint-range]')) {
      const key = input.dataset.paintRange as 'gradient' | 'split1' | 'split2' | 'angle1' | 'angle2';
      store.setPaint({ [key]: Number(input.value) } as Partial<PaintConfig>);
    } else if (input.matches('[data-paint-color-input]')) {
      const color = normalizeHex(input.value);
      if (color) updateZoneColor(color);
    } else if (input.matches('[data-paint-hex]')) {
      const color = normalizeHex(input.value);
      input.classList.toggle('is-invalid', !color);
      if (color) updateZoneColor(color);
    } else if (input.matches('[data-avatar-range]')) {
      const scale = Number(input.dataset.avatarScale ?? '1') || 1;
      setAvatarValue(input.dataset.avatarRange ?? '', Number(input.value) * scale);
      renderAvatarRange(input);
    } else if (input.matches('[data-avatar-hex]')) {
      const color = normalizeAvatarHex(input.value, '');
      input.classList.toggle('is-invalid', !color);
      if (color && input.dataset.avatarHex) setAvatarValue(input.dataset.avatarHex, color);
    }
  });

  root.addEventListener('change', (event) => {
    const input = event.target as HTMLInputElement;
    if (input.matches('[data-photo-file]')) {
      const file = input.files?.[0];
      if (file) void handlePhotoFile(file);
      return;
    }
    if (input.matches('[data-photo-video]')) {
      const file = input.files?.[0];
      if (file) void handleVideoFile(file);
      return;
    }
    if (input.matches('[data-paint-hex]')) {
      const color = normalizeHex(input.value);
      if (color) updateZoneColor(color);
      else {
        input.value = activePaintColor().toUpperCase();
        input.classList.remove('is-invalid');
        showToast('请输入 6 位 HEX 色值，例如 #E0342B', 'warning');
      }
      return;
    }
    if (input.matches('[data-avatar-hex]')) {
      const color = normalizeAvatarHex(input.value, '');
      if (color && input.dataset.avatarHex) {
        setAvatarValue(input.dataset.avatarHex, color);
        input.classList.remove('is-invalid');
      } else {
        const record = avatarStore.getAvatars().find((item) => item.id === avatarEditId);
        const fallback = input.dataset.avatarHex === 'gear.jersey.secondaryOverride'
          ? record?.gear.jersey.secondaryOverride ?? ''
          : record?.gear.jersey.primaryOverride ?? '';
        input.value = fallback.toUpperCase();
        input.classList.remove('is-invalid');
        showToast('请输入 6 位 HEX 色值，例如 #E0342B', 'warning');
      }
      return;
    }
    if (input.matches('[data-avatar-name]')) {
      const name = input.value.trim().slice(0, AVATAR_NAME_MAX) || '未命名形象';
      if (avatarEditId) avatarStore.updateAvatar(avatarEditId, { name });
      renderAvatarPanel();
      return;
    }
    if (input.matches('[data-avatar-flag]')) {
      if (input.dataset.avatarFlag) setAvatarValue(input.dataset.avatarFlag, input.checked);
      renderAvatarPanel();
    }
  });

  root.addEventListener('keydown', (event) => {
    const input = event.target as HTMLInputElement;
    if (event.key === 'Enter' && input.matches('[data-paint-hex], [data-avatar-hex], [data-avatar-name]')) input.blur();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    closeWheelPickers();
    if (!photoModal.hidden) {
      closePhotoModal();
      return;
    }
    if (currentView === 'fitting') cancelFitting();
  });

  document.addEventListener('keydown', (event) => {
    if (currentView !== 'hud') return;
    if (event.code === 'ArrowUp') {
      rideKeys.throttle = true;
      event.preventDefault();
    } else if (event.code === 'ArrowDown') {
      rideKeys.brake = true;
      event.preventDefault();
    } else if (event.code === 'Space') {
      rideKeys.sway = true;
      event.preventDefault();
    } else if (event.code === 'KeyC') {
      if (riding) {
        cycleRideCamera();
      }
    } else if (event.code === 'Escape') {
      switchView('workshop');
    }
  });

  document.addEventListener('keyup', (event) => {
    if (event.code === 'ArrowUp') rideKeys.throttle = false;
    else if (event.code === 'ArrowDown') rideKeys.brake = false;
    else if (event.code === 'Space') rideKeys.sway = false;
  });

  buildGauge();
  applySharedFromHash();
  renderPaintTabs();
  renderAvatarPanel();
  renderRiderPanel();
  riderStore.subscribe(() => renderRiderPanel());
  switchView('workshop');
  store.subscribe((state) => {
    bike.update(state);
    renderState(state);
  });
}
