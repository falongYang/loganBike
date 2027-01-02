<template>
  <view class="page" :data-weather-scene="weather" data-testid="page-fitting">
    <view class="stage" :class="`scene-${weather}`">
      <view id="fitting-stage" class="stage-inner" data-testid="fitting-stage" />
      <view class="scene-badge">
        <text class="scene-badge-text">{{ WEATHER_LABELS[weather] }}</text>
      </view>
    </view>

    <scroll-view scroll-y class="panel">
      <!-- F-NEW-001 贴合 Fitting：身高/跨高 → 目标 stack/reach → 推荐 1–3 款车架 + 每款偏差徽标 -->
      <view class="section fitting-fit" data-testid="fitting-form">
        <view class="fit-head">
          <text class="section-title">贴合 Fitting</text>
          <text class="fit-head-sub">填身高 / 跨高后点「计算贴合」→ 推荐车架 + 每款偏差徽标，点击推荐直接应用</text>
        </view>
        <FittingPanel :current-frame-id="state.frameId" />
      </view>

      <!-- F-FITTING-001 天气场景 -->
      <view class="section">
        <text class="section-title">天气场景</text>
        <view class="seg">
          <view
            v-for="w in WEATHERS"
            :key="w"
            class="seg-item"
            :class="{ active: weather === w }"
            :data-testid="`fitting-weather-${w}`"
            :aria-pressed="weather === w ? 'true' : 'false'"
            tabindex="0"
            role="button"
            @click="onWeather(w)"
            @keydown.enter="onWeather(w)"
            @keydown.space.prevent="onWeather(w)"
          >
            <text class="seg-text">{{ WEATHER_LABELS[w] }}</text>
          </view>
        </view>
      </view>

      <!-- F-FITTING-002 试装模式与分类 -->
      <view class="section">
        <text class="section-title">安装方式</text>
        <view class="seg">
          <view
            v-for="m in FIT_MODES"
            :key="m"
            class="seg-item"
            :class="{ active: fitMode === m }"
            :data-testid="`fit-mode-${m}`"
            :aria-pressed="fitMode === m ? 'true' : 'false'"
            tabindex="0"
            role="button"
            @click="onFitMode(m)"
            @keydown.enter="onFitMode(m)"
            @keydown.space.prevent="onFitMode(m)"
          >
            <text class="seg-text">{{ FIT_MODE_LABELS[m] }}</text>
          </view>
        </view>
      </view>

      <view class="section">
        <text class="section-title">试装分类</text>
        <view class="seg wrap">
          <view
            v-for="c in CATEGORIES"
            :key="c"
            class="seg-item"
            :class="{ active: fitCategory === c }"
            :data-testid="`fit-category-${c}`"
            :aria-pressed="fitCategory === c ? 'true' : 'false'"
            tabindex="0"
            role="button"
            @click="onCategory(c)"
            @keydown.enter="onCategory(c)"
            @keydown.space.prevent="onCategory(c)"
          >
            <text class="seg-text">{{ CATEGORY_LABELS[c] }}</text>
          </view>
        </view>
      </view>

      <!-- F-FITTING-003 配件卡带 -->
      <view class="section">
        <text class="section-title">{{ carouselTitle }}</text>
        <view id="fitting-carousel" class="carousel" tabindex="0" data-testid="fitting-carousel">
          <view class="carousel-track">
            <view
              v-for="item in carouselItems"
              :key="item.id"
              class="fit-card"
              :class="{ active: item.selected }"
              :data-testid="`fit-item-${fitCategory}`"
              :data-item-id="item.id"
              :aria-pressed="item.selected ? 'true' : 'false'"
              tabindex="0"
              role="button"
              @click="onPick(item)"
              @keydown.enter="onPick(item)"
              @keydown.space.prevent="onPick(item)"
            >
              <view class="fit-card-head">
                <text class="fit-card-name">{{ item.name }}</text>
                <text v-if="item.depth !== null" class="fit-card-depth">{{ item.depth }}mm</text>
              </view>
              <view v-if="item.depth !== null" class="rim-graph">
                <view class="rim-bar" :style="{ height: rimBarHeight(item.depth) }" />
              </view>
              <text class="fit-card-sub">{{ item.sub }}</text>
              <text v-if="item.price !== null" class="fit-card-price">¥ {{ item.price.toLocaleString('zh-CN') }}</text>
              <text v-else class="fit-card-price">未装 · 不选装</text>
            </view>
          </view>
        </view>
        <view class="carousel-nav">
          <button class="nav-btn" data-testid="carousel-prev" @click="scrollCarousel(-1)">上一组</button>
          <button class="nav-btn" data-testid="carousel-next" @click="scrollCarousel(1)">下一组</button>
        </view>
      </view>

      <!-- F-FITTING-004 试装差值对比 -->
      <view class="section delta-panel" data-testid="fitting-delta">
        <text class="section-title">试装差值</text>
        <text class="delta-note">差值基于进入赛道改装时的整车快照</text>
        <template v-if="deltas">
          <view class="delta-row" v-for="attr in deltas.attrs" :key="attr.key">
            <text class="delta-name">{{ attr.label }}</text>
            <text class="delta-value" :class="deltaClass(attr.delta)">{{ formatAttrDelta(attr.delta) }}</text>
          </view>
          <view class="delta-row">
            <text class="delta-name">重量差</text>
            <text class="delta-value" :class="deltaClass(deltas.weight)">{{ formatWeightDelta(deltas.weight) }} kg</text>
          </view>
          <view class="delta-row">
            <text class="delta-name">价格差</text>
            <text class="delta-value" :class="deltaClass(deltas.price)">¥ {{ formatPriceDelta(deltas.price) }}</text>
          </view>
        </template>
      </view>

      <!-- F-FITTING-006 当前配置与侧风 -->
      <view class="section" data-testid="fitting-config">
        <view class="config-head">
          <text class="section-title">当前配置</text>
          <text class="fit-label" data-testid="fitting-label">{{ fittingLabel }}</text>
        </view>
        <view class="config-row" v-for="line in configLines" :key="line.label" :data-testid="`config-${line.testid}`">
          <text class="config-label">{{ line.label }}</text>
          <text class="config-value">{{ line.value }}</text>
        </view>
      </view>

      <!-- F-FITTING-005 确认 / 取消 -->
      <view class="actions">
        <button class="action-btn primary" data-testid="fitting-confirm" @click="confirmFitting">确认安装</button>
        <button class="action-btn" data-testid="fitting-cancel" @click="cancelFitting">取消试装</button>
      </view>
    </scroll-view>
    <LbToast />
  </view>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue';
import { onHide, onReady, onShow } from '@dcloudio/uni-app';
import { appStore, createBikeScene } from '../../lib/runtime';
import { computeSummary } from '../../lib/store';
import {
  ATTRIBUTE_KEYS,
  ATTRIBUTE_LABELS,
  COMPUTERS,
  COMPUTER_SCREEN_LABELS,
  FRAMES,
  GROUPSETS,
  HANDLEBARS,
  HANDLEBAR_SHAPE_LABELS,
  MOUNTS,
  MOUNT_STYLE_LABELS,
  findComputer,
  findHandlebar,
  findMount,
  WHEELSETS
} from '../../lib/catalog';
import { WEATHERS, WEATHER_LABELS, rideWeather, setRideWeather } from '../../lib/rideEnv';
import type { BikeController, BuildState } from '../../lib/types';
import LbToast from '../../components/LbToast.vue';
import FittingPanel from '../../components/FittingPanel.vue';
import { showToast } from '../../components/toast';

const FIT_MODES = ['all', 'front', 'rear'] as const;
type FitMode = (typeof FIT_MODES)[number];
const FIT_MODE_LABELS: Record<FitMode, string> = { all: '整套', front: '仅前轮', rear: '仅后轮' };

// F-NEW-011：试装分类新增车把 / 码表 / 码表架三类真实分类（替换旧占位）。
const CATEGORIES = ['complete', 'wheels', 'groupset', 'handlebar', 'computer', 'mount'] as const;
type FitCategory = (typeof CATEGORIES)[number];
const CATEGORY_LABELS: Record<FitCategory, string> = {
  complete: '整车',
  wheels: '轮组',
  groupset: '套件',
  handlebar: '车把',
  computer: '码表',
  mount: '码表架'
};
/** 座舱配件卡带里「未装」卡片的占位 id（不会与目录 id 冲突）。 */
const NONE_ID = 'none';

const weather = rideWeather;
const fitMode = ref<FitMode>('all');
const fitCategory = ref<FitCategory>('complete');

const state = ref<BuildState>(appStore.getState());
let bike: BikeController | null = null;
let unsubscribe: (() => void) | null = null;
// 交付总 D2 热修（动态验收 round1/2 F2）：baseline 原为普通 let，computed 依赖不触发重算，
// 试装差值面板恒为空态（.delta-row=0）。改为 ref 后选中配件即刻出差值。
const baseline = ref<BuildState | null>(null);

const summary = computed(() => computeSummary(state.value));

// F-FITTING-004 差值相对进入改装页（或最近一次确认安装）的快照
const baseSummary = computed(() => (baseline.value ? computeSummary(baseline.value) : null));
const deltas = computed(() => {
  const base = baseSummary.value;
  if (!base) return null;
  const cur = summary.value;
  const attrs = ATTRIBUTE_KEYS.map((key) => ({
    key,
    label: ATTRIBUTE_LABELS[key],
    delta: Number((cur.attributes[key] - base.attributes[key]).toFixed(2))
  }));
  return {
    attrs,
    weight: Number((cur.weight - base.weight).toFixed(3)),
    price: cur.price - base.price
  };
});

interface CarouselItem {
  id: string;
  name: string;
  sub: string;
  /** null = 未装（不选装），不显示价格。 */
  price: number | null;
  depth: number | null;
  selected: boolean;
}

const carouselItems = computed<CarouselItem[]>(() => {
  if (fitCategory.value === 'complete') {
    return FRAMES.map((frame) => ({
      id: frame.id,
      name: `${frame.brand} ${frame.name}`,
      sub: `${frame.position} · ${frame.weight.toFixed(3)} kg`,
      price: frame.price,
      depth: null,
      selected: state.value.frameId === frame.id
    }));
  }
  if (fitCategory.value === 'groupset') {
    return GROUPSETS.map((group) => ({
      id: group.id,
      name: group.name,
      sub: `${group.crank} / ${group.cassette}`,
      price: group.price,
      depth: null,
      selected: state.value.groupsetId === group.id
    }));
  }
  if (fitCategory.value === 'handlebar') {
    return [
      {
        id: NONE_ID,
        name: '未装',
        sub: '不选装车把 · 保留原厂弯把',
        price: null,
        depth: null,
        selected: !state.value.handlebarId
      },
      ...HANDLEBARS.map((bar) => ({
        id: bar.id,
        name: bar.name,
        sub: `${HANDLEBAR_SHAPE_LABELS[bar.shape]} · 把宽 ${bar.width}mm · 前伸 ${bar.reach}mm · 落差 ${bar.drop}mm · ${bar.weight}g`,
        price: bar.price,
        depth: null,
        selected: state.value.handlebarId === bar.id
      }))
    ];
  }
  if (fitCategory.value === 'computer') {
    return [
      {
        id: NONE_ID,
        name: '未装',
        sub: '不选装码表 · 把上不留码表机身',
        price: null,
        depth: null,
        selected: !state.value.computerId
      },
      ...COMPUTERS.map((computer) => ({
        id: computer.id,
        name: computer.name,
        sub: `${COMPUTER_SCREEN_LABELS[computer.screen]} ${computer.screenSize}″ · ${computer.gnss} · 续航 ${computer.batteryHours}h · ${computer.weight}g`,
        price: computer.price,
        depth: null,
        selected: state.value.computerId === computer.id
      }))
    ];
  }
  if (fitCategory.value === 'mount') {
    return [
      {
        id: NONE_ID,
        name: '未装',
        sub: '不选装码表架 · 仅保留把立',
        price: null,
        depth: null,
        selected: !state.value.mountId
      },
      ...MOUNTS.map((mount) => ({
        id: mount.id,
        name: mount.name,
        sub: `${MOUNT_STYLE_LABELS[mount.style]} · 夹径 ${mount.clampDiameter}mm · 长度 ${mount.length}mm · ${mount.weight}g`,
        price: mount.price,
        depth: null,
        selected: state.value.mountId === mount.id
      }))
    ];
  }
  return WHEELSETS.map((wheel) => ({
    id: wheel.id,
    name: `${wheel.brand} ${wheel.model}`,
    sub: `${wheel.feature} · 侧风 ${wheel.crosswind}`,
    price: wheel.price,
    depth: wheel.depth,
    selected: fitMode.value === 'rear'
      ? state.value.rearWheelId === wheel.id
      : state.value.frontWheelId === wheel.id
  }));
});

const carouselTitle = computed(() => `配件卡带（${CATEGORY_LABELS[fitCategory.value]} ${carouselItems.value.length} 件）`);

// F-FITTING-006 当前配置与侧风（整套/仅前取前轮，仅后取后轮）
const configLines = computed(() => {
  const s = summary.value;
  const crosswindWheel = fitMode.value === 'rear' ? s.rearWheel : s.frontWheel;
  // F-NEW-011 座舱配件当前状态（未装显示「未装」；配件不参与属性/重量/价格公式，仅展示）
  const cur = state.value;
  return [
    { testid: 'frame', label: '车架', value: `${s.frame.brand} ${s.frame.name}` },
    { testid: 'groupset', label: '套件', value: s.groupset.name },
    { testid: 'front-wheel', label: '前轮', value: `${s.frontWheel.brand} ${s.frontWheel.model}` },
    { testid: 'rear-wheel', label: '后轮', value: `${s.rearWheel.brand} ${s.rearWheel.model}` },
    { testid: 'crosswind', label: '侧风稳定性', value: crosswindWheel.crosswind },
    { testid: 'handlebar', label: '车把', value: findHandlebar(cur.handlebarId)?.name ?? '未装' },
    { testid: 'computer', label: '码表', value: findComputer(cur.computerId)?.name ?? '未装' },
    { testid: 'mount', label: '码表架', value: findMount(cur.mountId)?.name ?? '未装' }
  ];
});

const fittingLabel = computed(() => {
  if (fitCategory.value === 'complete') return '整车车架试装';
  if (fitCategory.value === 'groupset') return '传动套件试装';
  if (fitCategory.value === 'handlebar') return '车把试装';
  if (fitCategory.value === 'computer') return '码表试装';
  if (fitCategory.value === 'mount') return '码表架试装';
  if (fitMode.value === 'front') return '前轮试装';
  if (fitMode.value === 'rear') return '后轮试装';
  return '整套轮组试装';
});

function rimBarHeight(depth: number): string {
  return `${Math.round(8 + depth * 0.5)}px`;
}

// ── 交互 ──
function onWeather(next: typeof WEATHERS[number]): void {
  setRideWeather(next);
  bike?.setRideWeather?.(next);
}

function onFitMode(mode: FitMode): void {
  fitMode.value = mode;
  // F-FITTING-002：切换安装方式后分类自动回到"轮组"
  fitCategory.value = 'wheels';
}

function onCategory(category: FitCategory): void {
  fitCategory.value = category;
}

function onPick(item: CarouselItem): void {
  if (fitCategory.value === 'complete') {
    appStore.setFrame(item.id);
    return;
  }
  if (fitCategory.value === 'groupset') {
    appStore.setGroupSet(item.id);
    return;
  }
  // F-NEW-011：座舱配件三类 —— 选「未装」传 null 清空；其余写对应类别（appStore 自动通知 3D 重绘）
  if (fitCategory.value === 'handlebar') {
    appStore.setAccessory('handlebar', item.id === NONE_ID ? null : item.id);
    return;
  }
  if (fitCategory.value === 'computer') {
    appStore.setAccessory('computer', item.id === NONE_ID ? null : item.id);
    return;
  }
  if (fitCategory.value === 'mount') {
    appStore.setAccessory('mount', item.id === NONE_ID ? null : item.id);
    return;
  }
  // F-FITTING-002：整套模式同时写前后轮，否则写对应轴
  if (fitMode.value === 'all') {
    appStore.setWheel('front', item.id);
    appStore.setWheel('rear', item.id);
  } else {
    appStore.setWheel(fitMode.value, item.id);
  }
}

function scrollCarousel(direction: number): void {
  const el = document.getElementById('fitting-carousel');
  if (!el) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollBy({ left: direction * 360, behavior: reduced ? 'auto' : 'smooth' });
}

// ── F-FITTING-005 快照与恢复 ──
function captureBaseline(): void {
  baseline.value = appStore.getState();
}

function confirmFitting(): void {
  baseline.value = appStore.getState();
  showToast('安装已确认，当前配置已保留', 'success');
}

function cancelFitting(): void {
  if (!baseline.value) captureBaseline();
  const snap = baseline.value!;
  // 逐项 setter 恢复（无效 id 自动回退默认件）
  appStore.setFrame(snap.frameId);
  appStore.setWheel('front', snap.frontWheelId);
  appStore.setWheel('rear', snap.rearWheelId);
  appStore.setGroupSet(snap.groupsetId);
  appStore.setPaint({ ...snap.paint });
  // F-NEW-011 座舱配件一并恢复到快照（未装 → null 清空）
  appStore.setAccessory('handlebar', snap.handlebarId ?? null);
  appStore.setAccessory('computer', snap.computerId ?? null);
  appStore.setAccessory('mount', snap.mountId ?? null);
  showToast('已取消试装，配置已恢复', 'info');
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') cancelFitting();
}

// ── 生命周期 ──
onReady(() => {
  captureBaseline();
  const host = document.getElementById('fitting-stage');
  if (host) {
    bike = createBikeScene();
    bike.mount(host);
    bike.update(state.value);
    bike.setRideWeather?.(weather.value);
  }
  unsubscribe = appStore.subscribe((next) => {
    state.value = next;
    bike?.update(next);
  });
});

onShow(() => {
  window.addEventListener('keydown', onKeydown);
});

onHide(() => {
  window.removeEventListener('keydown', onKeydown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown);
  unsubscribe?.();
  unsubscribe = null;
  bike?.dispose();
  bike = null;
});

// ── 差值格式化（F-FITTING-004：|Δ|≤0.05 持平；重量 3 位小数；价格带 +/−）──
function deltaClass(value: number): string {
  if (Math.abs(value) <= 0.05) return 'flat';
  return value > 0 ? 'up' : 'down';
}

function formatAttrDelta(value: number): string {
  if (Math.abs(value) <= 0.05) return '· 持平';
  return `${value > 0 ? '↑ +' : '↓ '}${value.toFixed(1)}`;
}

function formatWeightDelta(value: number): string {
  if (Math.abs(value) <= 0.0005) return '±0.000';
  return `${value > 0 ? '+' : '−'}${Math.abs(value).toFixed(3)}`;
}

function formatPriceDelta(value: number): string {
  if (value === 0) return '±0';
  return `${value > 0 ? '+' : '−'}${Math.abs(value).toLocaleString('zh-CN')}`;
}
</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  /* H5 tabBar 50px + 导航栏 44px 由 uni-app 注入 --window-bottom/--window-top：按可视区定高，避免底部内容被 tabBar 遮挡 */
  height: calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px));
  background: var(--lb-bg);
}

/* F-FITTING-001 天气场景：观感由 3D 侧 applyRideWeather/setRideWeather 驱动，
   不对 .bike-stage canvas 使用 CSS filter（视觉打磨规范 §五 A5）。 */
.stage {
  flex: none;
  height: 38vh;
  min-height: 240px;
  position: relative;
  background: radial-gradient(ellipse at center, var(--lb-scene-dusk) 0%, var(--lb-surface-0) 100%);
  transition: background-color 300ms var(--lb-ease-in-out);
}

.stage-inner {
  width: 100%;
  height: 100%;
}

.scene-badge {
  position: absolute;
  top: 16rpx;
  right: 16rpx;
  background: var(--lb-glass);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  border: 1rpx solid var(--lb-line);
  border-radius: 999rpx;
  padding: 8rpx 20rpx;
  box-shadow: var(--lb-e2);
}

.scene-badge-text {
  font-size: 22rpx;
  color: var(--lb-text);
}

.panel {
  flex: 1;
  padding: 24rpx;
}

.section {
  margin-bottom: 28rpx;
  background: var(--lb-surface-2);
  border: 1rpx solid var(--lb-line);
  border-radius: 16rpx;
  padding: 20rpx;
  box-shadow: var(--lb-e1);
}

.section-title {
  display: block;
  font-size: 28rpx;
  font-weight: 700;
  color: var(--lb-text);
  margin-bottom: 14rpx;
}

/* F-NEW-001 贴合 Fitting */
.fit-head {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  margin-bottom: 10rpx;
}

.fit-head .section-title {
  margin-bottom: 0;
}

.fit-head-sub {
  font-size: 21rpx;
  line-height: 1.5;
  color: var(--lb-text-2);
}

.seg {
  display: flex;
  gap: 12rpx;
  flex-wrap: nowrap;
}

.seg.wrap {
  flex-wrap: wrap;
}

.seg-item {
  padding: 12rpx 22rpx;
  border: 1rpx solid var(--lb-line);
  border-radius: 12rpx;
  background: var(--lb-surface-3);
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out);
}

.seg-item:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
}

.seg-item:active {
  transform: translateY(1px);
}

.seg-item:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.seg-item.active {
  border-color: var(--lb-brand);
  background: rgba(224, 52, 43, .16);
  box-shadow: var(--lb-e1), inset 3px 0 0 var(--lb-brand);
}

.seg-item.disabled {
  opacity: .45;
}

.seg-text {
  font-size: 24rpx;
  color: var(--lb-text-2);
}

.seg-item.active .seg-text {
  color: var(--lb-text);
}

.carousel {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.carousel:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.carousel-track {
  display: flex;
  gap: 16rpx;
  width: max-content;
  padding-bottom: 8rpx;
}

.fit-card {
  width: 280rpx;
  flex: none;
  background: var(--lb-surface-2);
  border: 1rpx solid var(--lb-line);
  border-radius: 16rpx;
  padding: 16rpx;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out);
}

.fit-card:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
  transform: translateY(-1px);
}

.fit-card:active {
  transform: translateY(1px);
}

.fit-card:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.fit-card.active {
  border-color: var(--lb-brand);
  background: rgba(224, 52, 43, .16);
  box-shadow: var(--lb-e1), inset 3px 0 0 var(--lb-brand);
}

.fit-card-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8rpx;
}

.fit-card-name {
  font-size: 24rpx;
  font-weight: 700;
  color: var(--lb-text);
}

.fit-card-depth {
  font-size: 22rpx;
  font-weight: 700;
  color: var(--lb-warning);
  font-variant-numeric: tabular-nums;
}

.rim-graph {
  height: 84rpx;
  display: flex;
  align-items: flex-end;
}

.rim-bar {
  width: 8px;
  background: linear-gradient(180deg, var(--lb-warning), #6b5a33);
  border-radius: 4px;
}

.fit-card-sub {
  font-size: 20rpx;
  color: var(--lb-text-2);
  line-height: 1.4;
}

.fit-card-price {
  font-size: 24rpx;
  font-weight: 700;
  color: var(--lb-warning);
  font-variant-numeric: tabular-nums;
}

.carousel-nav {
  display: flex;
  gap: 12rpx;
  margin-top: 14rpx;
}

.nav-btn {
  flex: 1;
  font-size: 24rpx;
  color: var(--lb-text);
  background: var(--lb-surface-3);
  border: 1rpx solid var(--lb-line);
  border-radius: 12rpx;
  padding: 10rpx 0;
  line-height: 1.4;
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out);
}

.nav-btn:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
}

.nav-btn:active {
  transform: translateY(1px);
}

.delta-note {
  display: block;
  font-size: 22rpx;
  color: var(--lb-text-2);
  margin-bottom: 12rpx;
}

.delta-row {
  display: flex;
  justify-content: space-between;
  padding: 8rpx 0;
  border-bottom: 1rpx solid var(--lb-line);
}

.delta-row:last-child {
  border-bottom: none;
}

.delta-name {
  font-size: 24rpx;
  color: var(--lb-text-2);
}

.delta-value {
  font-size: 24rpx;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.delta-value.up {
  color: var(--lb-danger);
}

.delta-value.down {
  color: var(--lb-success);
}

.delta-value.flat {
  color: var(--lb-text-2);
}

.config-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.fit-label {
  font-size: 22rpx;
  color: var(--lb-warning);
  background: rgba(233, 180, 76, .12);
  border: 1rpx solid rgba(233, 180, 76, .32);
  border-radius: 999rpx;
  padding: 6rpx 18rpx;
}

.config-row {
  display: flex;
  justify-content: space-between;
  gap: 16rpx;
  padding: 10rpx 0;
  border-bottom: 1rpx solid var(--lb-line);
}

.config-row:last-child {
  border-bottom: none;
}

.config-label {
  font-size: 24rpx;
  color: var(--lb-text-2);
  flex: none;
}

.config-value {
  font-size: 24rpx;
  color: var(--lb-text);
  text-align: right;
}

.actions {
  display: flex;
  gap: 16rpx;
  padding-bottom: 24rpx;
}

.action-btn {
  flex: 1;
  font-size: 26rpx;
  color: var(--lb-text);
  background: var(--lb-surface-3);
  border: 1rpx solid var(--lb-line);
  border-radius: 16rpx;
  padding: 16rpx 0;
  line-height: 1.4;
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out);
}

.action-btn:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
}

.action-btn:active {
  transform: translateY(1px);
}

.action-btn.primary {
  border-color: var(--lb-brand);
  background: rgba(224, 52, 43, .18);
  color: var(--lb-text);
  box-shadow: var(--lb-e1), var(--lb-glow-brand), inset 3px 0 0 var(--lb-brand);
}

.action-btn.primary:hover {
  background: rgba(224, 52, 43, .28);
  border-color: var(--lb-brand-hover);
}
</style>
