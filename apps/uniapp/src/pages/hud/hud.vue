<template>
  <view
    class="page"
    :class="{ 'hud-minimal': minimalHud }"
    :data-weather="weather"
    :data-camera-mode="cameraMode"
    :data-hud-minimal="minimalHud ? 'true' : 'false'"
    data-testid="page-hud"
  >
    <!-- F-NEW-012 成就条（aria-live，浮层不阻塞骑行） -->
    <view
      v-if="achievementBanner"
      class="achievement"
      data-testid="hud-achievement"
      :data-achievement-id="achievementBanner.id"
      role="status"
      aria-live="polite"
    >
      <text class="achievement-icon">🏆</text>
      <view class="achievement-body">
        <text class="achievement-title">成就达成 · {{ achievementBanner.name }}</text>
        <text class="achievement-sub">{{ achievementBanner.condition }}</text>
      </view>
    </view>
    <view class="stage">
      <view id="hud-stage" class="stage-inner" data-testid="hud-stage" />
    </view>

    <scroll-view scroll-y class="panel">
      <!-- 顶栏：排名 / 用时 / 状态 / 破风（F-HUD-003） -->
      <view v-if="!minimalHud" class="hud-row" data-testid="hud-top-row">
        <view class="card top-card">
          <view class="top-line">
            <text class="top-big">{{ telemetry.rank }}</text>
            <text class="top-unit">/ {{ telemetry.riders }} 名</text>
          </view>
          <text class="top-state">{{ telemetry.state }}</text>
          <text class="top-draft" :class="{ on: telemetry.drafting }">
            {{ telemetry.drafting ? '领骑破风' : '跟骑行进' }}
          </text>
        </view>
        <view class="card top-card">
          <text class="top-big">{{ formatTime(telemetry.time) }}</text>
          <text class="top-unit">用时</text>
          <text class="top-gap">前车 {{ telemetry.gap.toFixed(1) }}s</text>
        </view>
      </view>

      <!-- F-HUD-003 遥测卡：第一人称只保留速度 / 心率 / 能量（AC-1.5），第三人称完整 -->
      <view class="card telemetry" :data-minimal="minimalHud ? 'true' : 'false'" data-testid="hud-telemetry">
        <view class="tele-cell">
          <text class="tele-value" data-testid="hud-speed">{{ telemetry.speed.toFixed(1) }}</text>
          <text class="tele-unit">km/h 速度</text>
        </view>
        <view v-if="!minimalHud" class="tele-cell" data-testid="hud-cadence-cell">
          <text class="tele-value" data-testid="hud-cadence">{{ telemetry.cadence }}</text>
          <text class="tele-unit">rpm 踏频</text>
        </view>
        <view class="tele-cell">
          <text class="tele-value" data-testid="hud-hr">{{ telemetry.hr }}</text>
          <text class="tele-unit">bpm 心率</text>
        </view>
        <view v-if="!minimalHud" class="tele-cell" data-testid="hud-power-cell">
          <text class="tele-value" data-testid="hud-power">{{ telemetry.power }}</text>
          <text class="tele-unit">W 功率</text>
        </view>
        <view v-if="minimalHud" class="tele-cell" data-testid="hud-energy-cell">
          <text class="tele-value" data-testid="hud-energy">{{ telemetry.energy.toFixed(0) }}</text>
          <text class="tele-unit">% 能量</text>
        </view>
      </view>

      <!-- 速度表盘（0–120 km/h，240° 弧 + 指针） -->
      <view v-if="!minimalHud" class="card gauge-card" data-testid="hud-gauge-card">
        <view class="gauge">
          <view class="gauge-arc" />
          <view class="gauge-needle" :class="{ reduced: reducedMotion }" :style="needleStyle" />
          <view class="gauge-hub" />
          <text class="gauge-readout">{{ gaugeKmh.toFixed(0) }} km/h</text>
        </view>
        <view class="sub-row">
          <text class="sub-item">坡度 {{ telemetry.grade > 0 ? '+' : '' }}{{ telemetry.grade }}%</text>
          <text class="sub-item">里程 {{ telemetry.dist.toFixed(2) }} km</text>
        </view>
        <view class="energy-bar">
          <view class="energy-fill" :style="{ width: `${telemetry.energy}%` }" />
        </view>
        <text class="energy-label">能量 {{ telemetry.energy.toFixed(0) }}%（下限 5%）</text>
      </view>

      <!-- F-HUD-004 环境与侧风 -->
      <view v-if="!minimalHud" class="card env-card" data-testid="hud-env-card">
        <view class="env-cell">
          <text class="env-label">骑行环境</text>
          <text class="env-value" data-testid="hud-weather-text">{{ WEATHER_LABELS[weather] }}</text>
        </view>
        <view class="env-cell">
          <text class="env-label">时钟</text>
          <text class="env-value" data-testid="hud-clock">{{ clockText }}</text>
        </view>
        <view class="env-cell">
          <text class="env-label">侧风</text>
          <text class="env-value" data-testid="hud-wind">{{ windText }}</text>
        </view>
      </view>

      <!-- F-HUD-004 天气切换：写入共享 rideEnv 并同步 3D 场景 -->
      <view v-if="!minimalHud" class="card weather-switch" data-testid="hud-weather-switch">
        <button
          v-for="w in WEATHERS"
          :key="w"
          class="hud-act weather-btn"
          :class="{ active: weather === w }"
          :aria-pressed="weather === w ? 'true' : 'false'"
          :data-testid="`hud-weather-${w}`"
          @click="switchWeather(w)"
        >
          {{ WEATHER_LABELS[w] }}
        </button>
      </view>

      <!-- F-NEW-006 天气物理联动提示（HUD 侧；物理位移/制动系数属 lib，未改） -->
      <view v-if="!minimalHud && windAlert" class="alert-card wind" data-testid="hud-wind-alert" role="alert">
        <text class="alert-title">{{ windAlert.title }}</text>
        <text class="alert-detail">{{ windAlert.detail }}</text>
      </view>
      <view v-if="!minimalHud && wetAlert" class="alert-card wet" data-testid="hud-wet-alert" role="alert">
        <text class="alert-title">{{ wetAlert.title }}</text>
        <text class="alert-detail">{{ wetAlert.detail }}</text>
      </view>

      <!-- 迷你地图（固定路径，已知局限） -->
      <view v-if="!minimalHud" class="card map-card" data-testid="hud-map-card">
        <text class="map-title">迷你地图（示意路径）</text>
        <view class="mini-map">
          <view class="map-path" />
          <view class="map-arrow" :style="arrowStyle">▲</view>
        </view>
      </view>

      <!-- 控制按钮 -->
      <view class="controls">
        <button
          class="ctrl-btn"
          :class="{ riding: riding }"
          data-testid="hud-toggle"
          @click="toggleRide"
        >
          {{ riding ? '■ 结束试骑' : '▶ 开始试骑' }}
        </button>
        <button
          class="ctrl-btn"
          :class="{ recording: recording }"
          :aria-pressed="recording ? 'true' : 'false'"
          data-testid="hud-record"
          @click="toggleRecord"
        >
          {{ recording ? '■ 停止录制' : '● 录制骑行' }}
        </button>
        <button
          class="ctrl-btn"
          data-testid="hud-camera"
          :data-camera-mode="cameraMode"
          :disabled="!riding"
          @click="cycleCamera"
        >
          🎥 相机 {{ CAMERA_LABELS[cameraMode] }}
        </button>
      </view>
      <text class="hint" data-testid="hud-camera-hint">↑ 加速 · ↓ 刹车 · 空格 摇车 · C 切相机（跟拍→前方→第一人称）· Esc 返回装车</text>

      <!-- F-NEW-004 试骑数据对比（成绩列表 + 2–3 条对比面板 + 纯 CSS 条形图） -->
      <HudRideCompare v-if="!minimalHud" :rides="rides" :selected="selectedRideKeys" @toggle="toggleCompare" />
    </scroll-view>
    <LbToast />
  </view>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue';
import { onHide, onReady, onShow } from '@dcloudio/uni-app';
import { appStore, createBikeScene } from '../../lib/runtime';
import { nextRideCameraMode, rideCameraModeFromIndex } from '../../lib/bikeScene';
import { createAvatarStore } from '../../lib/avatar';
import { createRiderStore } from '../../lib/riders';
import {
  WEATHERS,
  WEATHER_BASE_WIND,
  WEATHER_LABELS,
  rideWeather,
  setRideWeather as setSharedRideWeather
} from '../../lib/rideEnv';
import type { BikeController, BuildState, RideCameraMode, RideInput, RideTelemetry, RideWeather } from '../../lib/types';
import LbToast from '../../components/LbToast.vue';
import HudRideCompare from '../../components/HudRideCompare.vue';
import { showToast } from '../../components/toast';
import {
  ACHIEVEMENTS,
  addRideResult,
  evaluateAchievements,
  evaluateWeatherAlerts,
  loadRideResults,
  makeRideResult,
  persistRideResults,
  type AchievementDef,
  type AchievementId,
  type RideResult
} from '../../features/rideRecords';

const weather = rideWeather;
const state = ref<BuildState>(appStore.getState());
const riding = ref(true);
const recording = ref(false);
// ── 需求7 三态相机：follow → front → firstPerson（C 键与 hud-camera 按钮共用本状态）──
const CAMERA_LABELS: Record<RideCameraMode, string> = {
  follow: '跟拍',
  front: '前方',
  firstPerson: '第一人称'
};
const cameraMode = ref<RideCameraMode>('follow');
// AC-1.5：仅第一人称（且试骑中）切到精简 HUD：速度 / 心率 / 能量
const minimalHud = computed(() => riding.value && cameraMode.value === 'firstPerson');
const avatarStore = createAvatarStore();
const riderStore = createRiderStore();
const reducedMotion = typeof window !== 'undefined'
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const INITIAL_TELEMETRY: RideTelemetry = {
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
  drafting: false
};
const telemetry = ref<RideTelemetry>({ ...INITIAL_TELEMETRY });
const envT = ref(0);

// 当前整车摘要（车架名 / 套件 / 前轮 crosswind / 气动评分），随 appStore.subscribe 更新
const summary = computed(() => {
  void state.value;
  return appStore.getSummary();
});

// ── F-NEW-004 成绩列表与对比选中（最多 3 条；以选中顺序首条为差值基准）──
const rides = ref<RideResult[]>(loadRideResults());
const selectedRideKeys = ref<number[]>([]);

// ── F-NEW-012 本次试骑成就状态（每次试骑开始清空 → 每项一次试骑只提示一次）──
const unlockedAchievements = ref<AchievementId[]>([]);
const achievementBanner = ref<AchievementDef | null>(null);
let achievementQueue: AchievementDef[] = [];
let achievementTimer: ReturnType<typeof setTimeout> | null = null;
let rideMaxSpeed = 0;

let bike: BikeController | null = null;
let unsubscribe: (() => void) | null = null;
let pageActive = false;
let rafId = 0;
let lastT = 0;
const keys: RideInput = { throttle: false, brake: false, sway: false };

// ── F-HUD-004 派生环境量 ──
const baseWind = computed(() => WEATHER_BASE_WIND[weather.value]);
const windValue = computed(() =>
  Math.max(0.2, baseWind.value + Math.sin(envT.value * 0.9) * 0.6)
);
const windText = computed(() => `${windValue.value.toFixed(1)} m/s`);
const clockText = computed(() => {
  // 时钟 = 14:32 + 骑行秒数（模 24h），非真实时钟（已知局限）
  const total = 14 * 3600 + 32 * 60 + Math.floor(telemetry.value.time);
  const hh = Math.floor(total / 3600) % 24;
  const mm = Math.floor((total % 3600) / 60);
  const ss = Math.floor(total % 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hh)}:${pad(mm)}:${pad(ss)}`;
});

// ── F-NEW-006 天气联动提示（HUD 侧判定；真实物理位移/刹车系数在 lib/bikeScene，未改）──
const weatherAlerts = computed(() => evaluateWeatherAlerts({
  weather: weather.value,
  windMs: windValue.value,
  speedKmh: riding.value ? telemetry.value.speed : 0,
  wheelCrosswind: summary.value.frontWheel.crosswind
}));
const windAlert = computed(() => weatherAlerts.value.find((alert) => alert.kind === 'high-wind') ?? null);
const wetAlert = computed(() => weatherAlerts.value.find((alert) => alert.kind === 'wet-brake') ?? null);

// ── 表盘：240° 弧映射 0–120 km/h，指针以竖直向上为 0°，范围 −120°…+120° ──
const gaugeKmh = computed(() => Math.min(120, Math.max(0, telemetry.value.speed)));
const needleStyle = computed(() => {
  const deg = (gaugeKmh.value / 120) * 240 - 120;
  return { transform: `rotate(${deg}deg)` };
});

// ── 迷你地图：矩形固定路径，箭头按骑行用时推进 ──
const arrowStyle = computed(() => {
  const period = 24;
  const t = (telemetry.value.time % period) / period;
  const w = 220;
  const h = 120;
  const inset = 14;
  const spanW = w - inset * 2;
  const spanH = h - inset * 2;
  const per = 2 * (spanW + spanH);
  let d = t * per;
  let x = inset;
  let y = inset;
  if (d < spanW) {
    x = inset + d;
    y = inset;
  } else if (d < spanW + spanH) {
    x = w - inset;
    y = inset + (d - spanW);
  } else if (d < 2 * spanW + spanH) {
    x = w - inset - (d - spanW - spanH);
    y = h - inset;
  } else {
    x = inset;
    y = h - inset - (d - 2 * spanW - spanH);
  }
  return { left: `${x}px`, top: `${y}px` };
});

function formatTime(seconds: number): string {
  const mm = Math.floor(seconds / 60);
  const rest = seconds - mm * 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(mm)}:${pad(Math.floor(rest))}.${Math.floor((rest % 1) * 10)}`;
}

// ── 骑行循环（rAF，dt clamp ≤0.08s）──
function loop(now: number): void {
  rafId = requestAnimationFrame(loop);
  const dt = Math.min((now - lastT) / 1000, 0.08);
  lastT = now;
  if (!pageActive || dt <= 0) return;
  envT.value += dt;
  if (riding.value && bike) {
    const nextTelemetry = bike.rideTick(dt, keys);
    telemetry.value = nextTelemetry;
    // 场景是相机状态的真值源：被骑手默认视角 / 其它入口改过时，下一帧同步回 HUD（两入口状态一致）
    const mode = rideCameraModeFromIndex(nextTelemetry.camera);
    if (mode !== cameraMode.value) cameraMode.value = mode;
    rideMaxSpeed = Math.max(rideMaxSpeed, telemetry.value.speed);
    const newly = evaluateAchievements(telemetry.value, unlockedAchievements.value);
    if (newly.length > 0) unlockAchievements(newly);
  }
}

function startLoop(): void {
  if (rafId) return;
  lastT = performance.now();
  rafId = requestAnimationFrame(loop);
}

function stopLoop(): void {
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
}

// ── F-NEW-012 成就条：队列逐项展示，每项一次试骑只提示一次 ──
function unlockAchievements(ids: AchievementId[]): void {
  unlockedAchievements.value = [...unlockedAchievements.value, ...ids];
  for (const id of ids) {
    const def = ACHIEVEMENTS.find((item) => item.id === id);
    if (def) achievementQueue.push(def);
  }
  if (!achievementBanner.value) showNextAchievement();
}

function showNextAchievement(): void {
  const next = achievementQueue.shift();
  if (!next) {
    achievementBanner.value = null;
    return;
  }
  achievementBanner.value = next;
  showToast(`成就达成：${next.name} · ${next.condition}`, 'success');
  if (achievementTimer) clearTimeout(achievementTimer);
  achievementTimer = setTimeout(() => {
    achievementTimer = null;
    showNextAchievement();
  }, 2200);
}

function resetAchievementUi(): void {
  if (achievementTimer) {
    clearTimeout(achievementTimer);
    achievementTimer = null;
  }
  achievementQueue = [];
  achievementBanner.value = null;
  unlockedAchievements.value = [];
}

function beginRideTracking(): void {
  rideMaxSpeed = 0;
  resetAchievementUi();
  telemetry.value = { ...INITIAL_TELEMETRY };
  cameraMode.value = 'follow';
  selectedRideKeys.value = selectedRideKeys.value.filter(
    (key) => rides.value.some((ride) => ride.savedAt === key)
  );
}

// ── F-NEW-004 结束试骑生成并持久化成绩（字段取自遥测与当前整车摘要，不硬编码）──
function recordRideResult(): void {
  const snapshot = telemetry.value;
  if (!(snapshot.time > 0)) return; // 尚无任何有效骑行帧，不生成空成绩
  const current = summary.value;
  const result = makeRideResult({
    buildName: `${current.frame.brand} ${current.frame.name}`.trim(),
    telemetry: snapshot,
    maxSpeed: rideMaxSpeed,
    groupsetId: current.groupset.id,
    groupsetName: current.groupset.name,
    aero: current.attributes.aero,
    achievements: unlockedAchievements.value,
    savedAt: Date.now()
  });
  const next = addRideResult(rides.value, result);
  rides.value = next;
  persistRideResults(next);
  selectedRideKeys.value = selectedRideKeys.value.filter(
    (key) => next.some((ride) => ride.savedAt === key)
  );
  showToast(`成绩已保存：${result.dist.toFixed(2)} km · 均速 ${result.avgSpeed.toFixed(1)} km/h`, 'success');
}

function toggleCompare(savedAt: number): void {
  if (selectedRideKeys.value.includes(savedAt)) {
    selectedRideKeys.value = selectedRideKeys.value.filter((key) => key !== savedAt);
    return;
  }
  if (selectedRideKeys.value.length >= 3) {
    showToast('最多选择 3 条成绩进行对比', 'warning');
    return;
  }
  selectedRideKeys.value = [...selectedRideKeys.value, savedAt];
}

// ── F-HUD-004 天气切换：同步共享状态 + 3D 场景天气 ──
function switchWeather(next: RideWeather): void {
  if (weather.value === next) return;
  setSharedRideWeather(next);
  bike?.setRideWeather?.(next);
}

// ── F-HUD-001 开始 / 结束试骑 ──
function toggleRide(): void {
  if (!bike) return;
  riding.value = !riding.value;
  keys.throttle = false;
  keys.brake = false;
  keys.sway = false;
  if (riding.value) {
    // 重新进入试骑：切回道路场景并恢复渲染/遥测循环
    beginRideTracking();
    bike.setRideMode(true);
    applyRiderSetup();
    bike.setRideWeather?.(weather.value);
    startLoop();
  } else {
    // 结束试骑：先留存成绩与成就，再退出骑乘场景回摄影棚并停止录制
    recordRideResult();
    resetAchievementUi();
    stopRecording();
    bike.setRideMode(false);
    cameraMode.value = 'follow';
  }
}

// ── F-HUD-006 / AC-S.4 相机三态：与 C 键共用同一循环与同一状态 ──
function cycleCamera(): void {
  if (!riding.value || !bike) return;
  const next = nextRideCameraMode(cameraMode.value);
  cameraMode.value = next;
  // 首选三态入口（0.8s smoothstep 补间、pov FOV 与 reducedMotion 硬切都在 lib 内处理）
  bike.setRideCameraMode?.(next);
}

/**
 * 进入试骑时把角色页的当前形象与当前骑手视点偏好接到 3D 场景
 * （与根 ui.ts startRide 同序：setRiderAvatar → setRiderPrefs → setRideMode(true) → setRideCameraMode(默认视角)）。
 */
function applyRiderSetup(): void {
  if (!bike) return;
  const avatars = avatarStore.getAvatars();
  const active = avatars.find((item) => item.id === avatarStore.getActiveAvatarId())
    ?? avatars.find((item) => item.isDefault)
    ?? avatars[0];
  if (active) bike.setRiderAvatar?.(active);
  const rider = riderStore.getCurrent();
  const defaultCamera = rider?.cameraDefault ?? 'follow';
  bike.setRiderPrefs?.({
    handedness: rider?.handedness ?? 'right',
    posture: rider?.posture ?? 'auto',
    defaultCamera
  });
  bike.setRideCameraMode?.(defaultCamera);
  cameraMode.value = defaultCamera;
}

// ── F-HUD-005 骑行录制（MediaRecorder WebM 导出）──
function toggleRecord(): void {
  if (recording.value) {
    stopRecording();
  } else {
    startRecording();
  }
}

let activeRecorder: MediaRecorder | null = null;

function startRecording(): void {
  const canvas = bike?.getCanvas?.();
  if (!canvas || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
    showToast('当前浏览器不支持骑行录制', 'warning');
    return;
  }
  if (recording.value) return; // 重复 start 幂等
  const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
    .find((item) => MediaRecorder.isTypeSupported(item));
  if (!mime) {
    showToast('当前浏览器不支持 WebM 录制', 'warning');
    return;
  }
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(canvas.captureStream(30), {
      mimeType: mime,
      videoBitsPerSecond: 6_000_000
    });
  } catch {
    showToast('当前浏览器不支持骑行录制', 'warning');
    return;
  }
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event: BlobEvent) => {
    if (event.data && event.data.size > 0) chunks.push(event.data);
  };
  recorder.onstop = () => {
    if (chunks.length === 0) {
      showToast('未捕获到录制数据', 'warning');
      return;
    }
    const blob = new Blob(chunks, { type: 'video/webm' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `LOGAN-RIDE-${Date.now()}.webm`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast('骑行录制已导出 WebM', 'success');
  };
  recorder.start(1000);
  activeRecorder = recorder;
  recording.value = true;
}

// 停止后合成 Blob 自动下载（结束试骑 / 离开 HUD 自动连带导出）
function stopRecording(): void {
  if (!recording.value || !activeRecorder) return;
  recording.value = false;
  const rec = activeRecorder;
  activeRecorder = null;
  rec.stop();
}

// ── F-HUD-002 键盘控制（仅 HUD 激活时绑定）──
function onKeydown(event: KeyboardEvent): void {
  if (!pageActive) return;
  switch (event.code) {
    case 'ArrowUp':
      keys.throttle = true;
      event.preventDefault();
      break;
    case 'ArrowDown':
      keys.brake = true;
      event.preventDefault();
      break;
    case 'Space':
      keys.sway = true;
      event.preventDefault();
      break;
    case 'KeyC':
      cycleCamera();
      break;
    case 'Escape':
      uni.switchTab({ url: '/pages/workshop/workshop' });
      break;
    default:
      break;
  }
}

function onKeyup(event: KeyboardEvent): void {
  switch (event.code) {
    case 'ArrowUp':
      keys.throttle = false;
      break;
    case 'ArrowDown':
      keys.brake = false;
      break;
    case 'Space':
      keys.sway = false;
      break;
    default:
      break;
  }
}

function bindKeys(): void {
  window.addEventListener('keydown', onKeydown);
  window.addEventListener('keyup', onKeyup);
}

function unbindKeys(): void {
  window.removeEventListener('keydown', onKeydown);
  window.removeEventListener('keyup', onKeyup);
  keys.throttle = false;
  keys.brake = false;
  keys.sway = false;
}

// ── 生命周期（F-HUD-001：进入自动开始、离开自动停止）──
function activate(): void {
  if (pageActive) return;
  pageActive = true;
  riding.value = true;
  beginRideTracking();
  bindKeys();
  if (bike) {
    bike.setRideMode(true);
    bike.update(state.value);
    applyRiderSetup();
    bike.setRideWeather?.(weather.value);
    startLoop();
  }
}

function deactivate(): void {
  if (!pageActive) return;
  pageActive = false;
  unbindKeys();
  stopLoop();
  if (riding.value) recordRideResult(); // 离开 HUD 自动结束试骑时同样留存成绩
  resetAchievementUi();
  stopRecording();
  bike?.setRideMode(false);
  cameraMode.value = 'follow';
}

onReady(() => {
  const host = document.getElementById('hud-stage');
  if (host) {
    bike = createBikeScene();
    bike.mount(host);
    bike.update(state.value);
  }
  unsubscribe = appStore.subscribe((next) => {
    state.value = next;
    bike?.update(next);
  });
  if (pageActive) {
    bike?.setRideMode(true);
    applyRiderSetup();
    bike?.setRideWeather?.(weather.value);
    startLoop();
  }
});

onShow(() => {
  activate();
});

onHide(() => {
  deactivate();
});

onUnmounted(() => {
  deactivate();
  resetAchievementUi();
  unsubscribe?.();
  unsubscribe = null;
  bike?.dispose();
  bike = null;
});
</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  /* H5 tabBar 50px + 导航栏 44px 由 uni-app 注入 --window-bottom/--window-top：按可视区定高，避免底部内容被 tabBar 遮挡 */
  height: calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px));
  background: var(--lb-bg);
}

.stage {
  flex: none;
  height: 44vh;
  min-height: 280px;
  background: radial-gradient(ellipse at center, #171221 0%, var(--lb-surface-0) 100%);
}

.stage-inner {
  width: 100%;
  height: 100%;
}

.panel {
  flex: 1;
  padding: 20rpx;
}

/* HUD 玻璃卡：--lb-glass 半透明深底 + 8px backdrop blur + e1 阴影（视觉打磨规范 §4.6） */
.card {
  background: var(--lb-glass);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  border: 1rpx solid var(--lb-line);
  border-radius: 16rpx;
  padding: 20rpx;
  margin-bottom: 16rpx;
  box-shadow: var(--lb-e1);
}

.hud-row {
  display: flex;
  gap: 16rpx;
}

.top-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  margin-bottom: 0;
}

.top-line {
  display: flex;
  align-items: baseline;
  gap: 8rpx;
}

.top-big {
  font-size: 44rpx;
  font-weight: 800;
  color: var(--lb-text);
  font-variant-numeric: tabular-nums;
  text-shadow: var(--lb-e1), var(--lb-text-shadow-hud);
}

.top-unit {
  font-size: 20rpx;
  color: var(--lb-text-2);
}

.top-state {
  font-size: 22rpx;
  color: var(--lb-warning);
}

.top-draft {
  font-size: 20rpx;
  color: var(--lb-text-2);
}

.top-draft.on {
  color: var(--lb-danger);
}

.top-gap {
  font-size: 20rpx;
  color: var(--lb-text-2);
  font-variant-numeric: tabular-nums;
}

.telemetry {
  display: flex;
}

.tele-cell {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4rpx;
}

.tele-value {
  font-size: 38rpx;
  font-weight: 700;
  color: var(--lb-text);
  font-variant-numeric: tabular-nums;
  text-shadow: var(--lb-e1), var(--lb-text-shadow-hud);
}

.tele-unit {
  font-size: 20rpx;
  color: var(--lb-text-2);
}

.gauge-card {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.gauge {
  position: relative;
  width: 300rpx;
  height: 170rpx;
  overflow: hidden;
}

.gauge-arc {
  position: absolute;
  top: 0;
  left: 10rpx;
  width: 280rpx;
  height: 280rpx;
  border-radius: 50%;
  background: conic-gradient(
    from 210deg,
    var(--lb-surface-4) 0deg,
    var(--lb-surface-4) 240deg,
    transparent 240deg,
    transparent 360deg
  );
  mask: radial-gradient(circle, transparent 0 96rpx, #000 97rpx);
  -webkit-mask: radial-gradient(circle, transparent 0 96rpx, #000 97rpx);
}

.gauge-needle {
  position: absolute;
  bottom: 10rpx;
  left: 50%;
  width: 4rpx;
  height: 120rpx;
  margin-left: -2rpx;
  background: linear-gradient(180deg, var(--lb-brand), var(--lb-brand) 70%, transparent);
  transform-origin: 50% 100%;
  transition: transform 120ms var(--lb-ease-out);
}

.gauge-needle.reduced {
  transition-property: none;
}

.gauge-hub {
  position: absolute;
  bottom: 2rpx;
  left: 50%;
  width: 16rpx;
  height: 16rpx;
  margin-left: -8rpx;
  border-radius: 50%;
  background: var(--lb-warning);
}

.gauge-readout {
  position: absolute;
  bottom: 4rpx;
  left: 50%;
  transform: translateX(-50%);
  font-size: 22rpx;
  color: var(--lb-text-2);
  font-variant-numeric: tabular-nums;
}

.sub-row {
  display: flex;
  gap: 32rpx;
  margin-top: 8rpx;
}

.sub-item {
  font-size: 22rpx;
  color: var(--lb-text-2);
  font-variant-numeric: tabular-nums;
}

.energy-bar {
  width: 100%;
  height: 14rpx;
  margin-top: 14rpx;
  background: var(--lb-surface-4);
  border-radius: 8rpx;
  overflow: hidden;
}

.energy-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--lb-success), var(--lb-warning));
}

.energy-label {
  margin-top: 8rpx;
  font-size: 20rpx;
  color: var(--lb-text-2);
  font-variant-numeric: tabular-nums;
}

.env-card {
  display: flex;
}

.env-cell {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  align-items: center;
}

.env-label {
  font-size: 20rpx;
  color: var(--lb-text-2);
}

.env-value {
  font-size: 24rpx;
  font-weight: 600;
  color: var(--lb-text);
  font-variant-numeric: tabular-nums;
}

.map-card {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.map-title {
  font-size: 22rpx;
  color: var(--lb-text-2);
  margin-bottom: 10rpx;
}

.mini-map {
  position: relative;
  width: 220px;
  height: 120px;
}

.map-path {
  position: absolute;
  inset: 14px;
  border: 2rpx solid var(--lb-line-strong);
  border-radius: 12rpx;
}

.map-arrow {
  position: absolute;
  width: 14px;
  height: 14px;
  margin-left: -7px;
  margin-top: -7px;
  font-size: 12px;
  color: var(--lb-brand);
  line-height: 14px;
  text-align: center;
}

.controls {
  display: flex;
  gap: 14rpx;
  margin-bottom: 12rpx;
}

.ctrl-btn {
  flex: 1;
  font-size: 24rpx;
  color: var(--lb-text);
  background: var(--lb-surface-3);
  border: 1rpx solid var(--lb-line);
  border-radius: 16rpx;
  padding: 14rpx 0;
  line-height: 1.4;
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out);
}

.ctrl-btn:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
  transform: translateY(-1px);
}

.ctrl-btn:active {
  transform: translateY(1px);
}

.ctrl-btn:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.ctrl-btn.riding {
  border-color: var(--lb-success);
}

.ctrl-btn.recording {
  border-color: var(--lb-brand);
  background: rgba(224, 52, 43, .18);
  box-shadow: var(--lb-e1), var(--lb-glow-brand);
}

.ctrl-btn[disabled] {
  opacity: 0.45;
}

.hint {
  display: block;
  text-align: center;
  font-size: 20rpx;
  color: var(--lb-text-2);
  margin-bottom: 30rpx;
}

/* ── F-NEW-012 成就条（浮层顶部，pointer-events:none 不阻塞骑行操作） ── */
.achievement {
  position: fixed;
  top: 16rpx;
  left: 50%;
  z-index: 998;
  display: flex;
  align-items: center;
  gap: 12rpx;
  max-width: 90vw;
  padding: 12rpx 20rpx;
  background: var(--lb-glass);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  border: 1rpx solid var(--lb-line);
  border-left: 6rpx solid var(--lb-success);
  border-radius: 12rpx;
  box-shadow: var(--lb-e3);
  pointer-events: none;
  transform: translateX(-50%);
  transition: opacity 180ms var(--lb-ease-out);
  animation: hud-achieve-in 300ms var(--lb-ease-out) both;
}

@keyframes hud-achieve-in {
  from {
    opacity: 0;
    transform: translateX(-50%) translateY(-10rpx);
  }
  to {
    opacity: 1;
    transform: translateX(-50%) translateY(0);
  }
}

.achievement-icon {
  flex: none;
  font-size: 28rpx;
  line-height: 1;
}

.achievement-body {
  display: flex;
  flex-direction: column;
  gap: 2rpx;
  min-width: 0;
}

.achievement-title {
  font-size: 22rpx;
  font-weight: 700;
  color: var(--lb-text);
}

.achievement-sub {
  font-size: 20rpx;
  color: var(--lb-text-2);
}

/* ── F-HUD-004 天气切换 ── */
.weather-switch {
  display: flex;
  gap: 12rpx;
  padding: 12rpx;
}

.hud-act {
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out);
}

.hud-act:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
  transform: translateY(-1px);
}

.hud-act:active {
  transform: translateY(1px);
}

.hud-act:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.weather-btn {
  flex: 1;
  margin: 0;
  padding: 8rpx 4rpx;
  font-size: 20rpx;
  line-height: 1.4;
  color: var(--lb-text-2);
  background: var(--lb-surface-3);
  border: 1rpx solid var(--lb-line);
  border-radius: 999rpx;
}

.weather-btn.active {
  color: var(--lb-selected-text);
  background: var(--lb-selected-bg);
  border-color: var(--lb-selected-bg);
}

/* ── F-NEW-006 天气联动提示条（HUD 侧） ── */
.alert-card {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  padding: 16rpx 20rpx;
  margin-bottom: 16rpx;
  background: var(--lb-glass);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  border: 1rpx solid var(--lb-line);
  border-left: 6rpx solid var(--lb-warning);
  border-radius: 12rpx;
  box-shadow: var(--lb-e1);
}

.alert-card.wet {
  border-left-color: var(--lb-danger);
}

.alert-title {
  font-size: 22rpx;
  font-weight: 700;
  color: var(--lb-warning);
}

.alert-card.wet .alert-title {
  color: var(--lb-danger);
}

.alert-detail {
  font-size: 20rpx;
  color: var(--lb-text);
  line-height: 1.5;
}
</style>
