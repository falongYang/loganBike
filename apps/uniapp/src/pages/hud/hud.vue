<template>
  <view class="page" data-testid="page-hud">
    <view class="stage">
      <view id="hud-stage" class="stage-inner" data-testid="hud-stage" />
    </view>

    <scroll-view scroll-y class="panel">
      <!-- 顶栏：排名 / 用时 / 状态 / 破风（F-HUD-003） -->
      <view class="hud-row">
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

      <!-- F-HUD-003 遥测卡 -->
      <view class="card telemetry" data-testid="hud-telemetry">
        <view class="tele-cell">
          <text class="tele-value" data-testid="hud-speed">{{ telemetry.speed.toFixed(1) }}</text>
          <text class="tele-unit">km/h 速度</text>
        </view>
        <view class="tele-cell">
          <text class="tele-value" data-testid="hud-cadence">{{ telemetry.cadence }}</text>
          <text class="tele-unit">rpm 踏频</text>
        </view>
        <view class="tele-cell">
          <text class="tele-value" data-testid="hud-hr">{{ telemetry.hr }}</text>
          <text class="tele-unit">bpm 心率</text>
        </view>
        <view class="tele-cell">
          <text class="tele-value" data-testid="hud-power">{{ telemetry.power }}</text>
          <text class="tele-unit">W 功率</text>
        </view>
      </view>

      <!-- 速度表盘（0–120 km/h，240° 弧 + 指针） -->
      <view class="card gauge-card">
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
      <view class="card env-card">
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

      <!-- 迷你地图（固定路径，已知局限） -->
      <view class="card map-card">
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
          :disabled="!riding"
          @click="cycleCamera"
        >
          🎥 相机 {{ camIndex === 0 ? '跟拍' : '侧拍' }}
        </button>
      </view>
      <text class="hint">↑ 加速 · ↓ 刹车 · 空格 摇车 · C 切相机 · Esc 返回装车</text>
    </scroll-view>
    <LbToast />
  </view>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue';
import { onHide, onReady, onShow } from '@dcloudio/uni-app';
import { appStore, createBikeScene } from '../../lib/runtime';
import { WEATHER_BASE_WIND, WEATHER_LABELS, rideWeather } from '../../lib/rideEnv';
import type { BikeController, BuildState, RideInput, RideTelemetry } from '../../lib/types';
import LbToast from '../../components/LbToast.vue';
import { showToast } from '../../components/toast';

const weather = rideWeather;
const state = ref<BuildState>(appStore.getState());
const riding = ref(true);
const recording = ref(false);
const camIndex = ref(0);
const reducedMotion = typeof window !== 'undefined'
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const telemetry = ref<RideTelemetry>({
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
});
const envT = ref(0);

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
    telemetry.value = bike.rideTick(dt, keys);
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

// ── F-HUD-001 开始 / 结束试骑 ──
function toggleRide(): void {
  if (!bike) return;
  riding.value = !riding.value;
  keys.throttle = false;
  keys.brake = false;
  keys.sway = false;
  if (riding.value) {
    // 重新进入试骑：切回道路场景并恢复渲染/遥测循环
    bike.setRideMode(true);
    bike.setRideWeather?.(weather.value);
    startLoop();
  } else {
    // 结束试骑：退出骑乘场景回摄影棚（否则场景停止渲染会停留在最后一帧/黑屏），并停止录制
    stopRecording();
    bike.setRideMode(false);
  }
}

// ── F-HUD-006 相机 ──
function cycleCamera(): void {
  if (!riding.value || !bike) return;
  camIndex.value = (camIndex.value + 1) % 2;
  bike.setRideCamera?.(camIndex.value);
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
  bindKeys();
  if (bike) {
    bike.setRideMode(true);
    bike.update(state.value);
    bike.setRideWeather?.(weather.value);
    startLoop();
  }
}

function deactivate(): void {
  if (!pageActive) return;
  pageActive = false;
  unbindKeys();
  stopLoop();
  stopRecording();
  bike?.setRideMode(false);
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
  height: 100vh;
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
</style>
