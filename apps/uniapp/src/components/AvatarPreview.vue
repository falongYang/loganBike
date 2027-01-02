<template>
  <view class="avatar-preview">
    <view
      id="role-preview-stage"
      class="preview-stage"
      data-testid="role-preview-stage"
      :data-camera-mode="cameraMode"
      :data-preview-active="active ? 'true' : 'false'"
    />
    <view class="preview-caption">
      <text class="preview-caption-text" data-testid="role-preview-caption">{{ caption }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, watch, type PropType } from 'vue';
import { appStore, createBikeScene } from '../lib/runtime';
import type { AvatarConfig, BikeController, RideCameraMode, RiderViewPrefs } from '../lib/types';

/**
 * 角色页 3D 预览。
 * 根 bikeScene 的骑手只在骑行场景（setRideMode(true)）下可见，摄影棚 focus 预设仅覆盖整车 5 个部件，
 * 因此这里走真实可用路径：进入骑行场景 → setRiderAvatar / setRiderPrefs → setRideCameraMode(follow/front/firstPerson)，
 * 每帧用车速为 0 的 rideTick 推进相机补间与骑手 idle 姿态。
 */
const props = defineProps({
  avatar: { type: Object as PropType<AvatarConfig>, required: true },
  cameraMode: { type: String as PropType<RideCameraMode>, default: 'follow' },
  riderPrefs: { type: Object as PropType<RiderViewPrefs | null>, default: null },
  active: { type: Boolean, default: true }
});

const CAMERA_CAPTIONS: Record<RideCameraMode, string> = {
  follow: '跟拍 · 侧后方视角，查看骑行服与车身比例',
  front: '前方 · 正面视角，查看脸型、头盔与上身姿态',
  firstPerson: '第一人称 · 把位视角，检查手臂与把横的相对位置'
};

const cameraMode = computed(() => props.cameraMode);
const caption = computed(() => CAMERA_CAPTIONS[props.cameraMode]);

let bike: BikeController | null = null;
let unsubscribe: (() => void) | null = null;
let rafId = 0;
let lastT = 0;
let mounted = false;

function stopLoop(): void {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
}

function loop(now: number): void {
  if (!bike) return;
  const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
  lastT = now;
  bike.rideTick(dt, { throttle: false, brake: false, sway: false });
  rafId = requestAnimationFrame(loop);
}

function startLoop(): void {
  stopLoop();
  lastT = performance.now();
  rafId = requestAnimationFrame(loop);
}

function pushRider(): void {
  if (!bike) return;
  bike.setRiderAvatar?.(props.avatar);
  if (props.riderPrefs) bike.setRiderPrefs?.({ ...props.riderPrefs });
}

function enterRide(): void {
  if (!bike || !props.active) return;
  bike.update(appStore.getState());
  pushRider();
  bike.setRideWeather?.('sunny');
  bike.setRideMode(true);
  bike.setRideCameraMode?.(props.cameraMode);
  startLoop();
}

function leaveRide(): void {
  stopLoop();
  bike?.setRideMode(false);
}

// 只关心会驱动骑手网格重建的字段：改名不触发重装骑手。
watch(
  () => props.avatar.body,
  () => {
    if (mounted) pushRider();
  },
  { deep: true }
);
watch(
  () => props.avatar.head,
  () => {
    if (mounted) pushRider();
  },
  { deep: true }
);
watch(
  () => props.avatar.gear,
  () => {
    if (mounted) pushRider();
  },
  { deep: true }
);

watch(
  () => props.riderPrefs,
  () => {
    if (mounted && props.riderPrefs) bike?.setRiderPrefs?.({ ...props.riderPrefs });
  },
  { deep: true }
);

watch(
  () => props.cameraMode,
  (mode) => {
    if (mounted) bike?.setRideCameraMode?.(mode);
  }
);

watch(
  () => props.active,
  (on) => {
    if (!mounted) return;
    if (on) enterRide();
    else leaveRide();
  }
);

onMounted(async () => {
  await nextTick();
  if (typeof document === 'undefined') return;
  const host = document.getElementById('role-preview-stage');
  if (!host) return;
  bike = createBikeScene();
  bike.mount(host);
  unsubscribe = appStore.subscribe((next) => {
    bike?.update(next);
  });
  mounted = true;
  enterRide();
});

onUnmounted(() => {
  mounted = false;
  stopLoop();
  unsubscribe?.();
  unsubscribe = null;
  bike?.dispose();
  bike = null;
});
</script>

<style scoped>
.avatar-preview {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.preview-stage {
  position: relative;
  width: 100%;
  height: 620rpx;
  background: var(--lb-surface-0);
  border: 2rpx solid var(--lb-line);
  border-radius: 16rpx;
  overflow: hidden;
  box-shadow: var(--lb-e2);
}

.preview-caption {
  display: flex;
  padding: 0 4rpx;
}

.preview-caption-text {
  color: var(--lb-text-2);
  font-size: 24rpx;
  line-height: 1.5;
}
</style>
