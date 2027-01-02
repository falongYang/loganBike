// wave B 同步验收：HUD 三态相机 + 第一人称精简 HUD（AC-1.5 / AC-S.4）+ 角色页契约（源码断言，无 DOM 依赖）
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const hudVue = readFileSync(fileURLToPath(new URL('../src/pages/hud/hud.vue', import.meta.url)), 'utf8');
const roleVue = readFileSync(fileURLToPath(new URL('../src/pages/role/role.vue', import.meta.url)), 'utf8');
const previewVue = readFileSync(
  fileURLToPath(new URL('../src/components/AvatarPreview.vue', import.meta.url)),
  'utf8'
);

describe('HUD 三态相机（AC-S.4）', () => {
  it('C 键与 hud-camera 按钮共用 cycleCamera → nextRideCameraMode → setRideCameraMode', () => {
    expect(hudVue).toContain('function cycleCamera(): void');
    expect(hudVue).toMatch(/case 'KeyC':\s*cycleCamera\(\);/);
    expect(hudVue).toContain('const next = nextRideCameraMode(cameraMode.value);');
    expect(hudVue).toContain('bike.setRideCameraMode?.(next);');
    expect(hudVue).toContain('nextRideCameraMode, rideCameraModeFromIndex');
    expect(hudVue).not.toContain('camIndex');
    // 二态旧文案与旧 API 不再保留
    expect(hudVue).not.toContain("'侧拍'");
    expect(hudVue).not.toContain('bike.setRideCamera?.(');
  });

  it('按钮文案与 data-camera-mode 随三态变化，遥测相机字段回同步 HUD 状态', () => {
    expect(hudVue).toContain("follow: '跟拍'");
    expect(hudVue).toContain("front: '前方'");
    expect(hudVue).toContain("firstPerson: '第一人称'");
    expect(hudVue).toContain('🎥 相机 {{ CAMERA_LABELS[cameraMode] }}');
    expect(hudVue).toMatch(/data-testid="hud-camera"\s+:data-camera-mode="cameraMode"/);
    expect(hudVue).toContain('const mode = rideCameraModeFromIndex(nextTelemetry.camera);');
    expect(hudVue).toContain(':data-camera-mode="cameraMode"');
    expect(hudVue).toContain('C 切相机（跟拍→前方→第一人称）');
  });

  it('进入试骑时接入当前形象与骑手默认视角（与根 ui.ts startRide 同序）', () => {
    expect(hudVue).toContain('function applyRiderSetup(): void');
    expect(hudVue).toContain('avatarStore.getActiveAvatarId()');
    expect(hudVue).toContain('riderStore.getCurrent()');
    expect(hudVue).toContain('bike.setRiderAvatar?.(active)');
    expect(hudVue).toContain('bike.setRiderPrefs?.(');
    expect(hudVue).toContain('bike.setRideCameraMode?.(defaultCamera)');
    expect(hudVue).toMatch(/bike\.setRideMode\(true\);\s*bike\.update\(state\.value\);\s*applyRiderSetup\(\);/);
    expect(hudVue).toContain('cameraMode.value = defaultCamera;');
  });
});

describe('第一人称精简 HUD（AC-1.5）', () => {
  it('minimalHud 仅在试骑中且 firstPerson 时为真，并写到页面根属性', () => {
    expect(hudVue).toContain("const minimalHud = computed(() => riding.value && cameraMode.value === 'firstPerson');");
    expect(hudVue).toContain(':data-hud-minimal="minimalHud ? \'true\' : \'false\'"');
    expect(hudVue).toContain(":class=\"{ 'hud-minimal': minimalHud }\"");
  });

  it('遥测卡第一人称只保留速度/心率/能量，踏频与功率被 v-if 移除（无 DOM 残留）', () => {
    expect(hudVue).toContain('data-testid="hud-speed"');
    expect(hudVue).toContain('data-testid="hud-hr"');
    expect(hudVue).toMatch(/<view v-if="minimalHud" class="tele-cell" data-testid="hud-energy-cell">/);
    expect(hudVue).toContain('data-testid="hud-energy"');
    expect(hudVue).toContain("{{ telemetry.energy.toFixed(0) }}");
    expect(hudVue).toMatch(/<view v-if="!minimalHud" class="tele-cell" data-testid="hud-cadence-cell">/);
    expect(hudVue).toMatch(/<view v-if="!minimalHud" class="tele-cell" data-testid="hud-power-cell">/);
  });

  it('第三人称完整 HUD 的其余卡片都在 minimalHud 下 v-if 隐藏，切回即恢复', () => {
    for (const marker of [
      '<view v-if="!minimalHud" class="hud-row" data-testid="hud-top-row">',
      '<view v-if="!minimalHud" class="card gauge-card" data-testid="hud-gauge-card">',
      '<view v-if="!minimalHud" class="card env-card" data-testid="hud-env-card">',
      '<view v-if="!minimalHud" class="card weather-switch" data-testid="hud-weather-switch">',
      '<view v-if="!minimalHud && windAlert" class="alert-card wind" data-testid="hud-wind-alert" role="alert">',
      '<view v-if="!minimalHud && wetAlert" class="alert-card wet" data-testid="hud-wet-alert" role="alert">',
      '<view v-if="!minimalHud" class="card map-card" data-testid="hud-map-card">',
      '<HudRideCompare v-if="!minimalHud" :rides="rides" :selected="selectedRideKeys" @toggle="toggleCompare" />'
    ]) {
      expect(hudVue).toContain(marker);
    }
  });

  it('既有 F-NEW-004/006/012 能力与 testid 未被破坏', () => {
    for (const id of [
      'hud-achievement',
      'hud-toggle',
      'hud-record',
      'hud-telemetry',
      'hud-weather-text',
      'hud-clock',
      'hud-wind',
      'hud-weather-switch',
      'hud-wind-alert',
      'hud-wet-alert'
    ]) {
      expect(hudVue).toContain(`data-testid="${id}"`);
    }
    expect(hudVue).toContain('<HudRideCompare');
    expect(hudVue).toContain('evaluateAchievements(telemetry.value, unlockedAchievements.value)');
    expect(hudVue).toContain('evaluateWeatherAlerts');
    expect(hudVue).toContain('<LbToast />');
  });
});

describe('角色页 P0 契约（角色形象系统规格）', () => {
  it('保留 3 个预设入口且从 lib 读取预设（不硬编码参数）', () => {
    expect(roleVue).toContain('presetAvatarRecords()');
    expect(roleVue).toContain("'role-preset-' + preset.id.replace('preset-', '')");
    expect(roleVue).toContain('data-testid="role-random"');
    expect(roleVue).toContain('data-testid="role-create"');
    expect(roleVue).toContain("makeAvatarConfig('新形象')");
    expect(roleVue).toContain("randomPick(FACE_SHAPES)");
    expect(roleVue).toContain('randomPick(HAIR_STYLES)');
    expect(roleVue).toContain('randomPick(HELMET_STYLES)');
    expect(roleVue).toContain('randomPick(JERSEY_STYLES)');
    expect(roleVue).toContain('randomPick(GLOVE_STYLES)');
    expect(roleVue).toContain('randomPick(SHOE_STYLES)');
  });

  it('编辑器字段覆盖 名字/脸型/发型/色卡/五官/身体/四肢/装备', () => {
    for (const id of [
      'role-name',
      'role-face-options',
      'role-hair-options',
      'role-skin-swatches',
      'role-haircolor-swatches',
      'role-brow-thickness',
      'role-brow-angle',
      'role-brow-height',
      'role-eyes-size',
      'role-eyes-spacing',
      'role-eyes-lidfold',
      'role-nose-width',
      'role-nose-length',
      'role-mouth-width',
      'role-mouth-curve',
      'role-height',
      'role-weight',
      'role-shape-slim',
      'role-shape-athletic',
      'role-shape-sturdy',
      'role-arm-ratio',
      'role-leg-ratio',
      'role-helmet-options',
      'role-jersey-options',
      'role-paint-link',
      'role-gloves-options',
      'role-shoes-options'
    ]) {
      expect(roleVue).toContain(`data-testid="${id}"`);
    }
    expect(roleVue).toContain(':maxlength="AVATAR_NAME_MAX"');
    expect(roleVue).toContain(':min="BODY_HEIGHT_MIN" :max="BODY_HEIGHT_MAX"');
    expect(roleVue).toContain(':min="LIMB_RATIO_MIN" :max="LIMB_RATIO_MAX"');
    expect(roleVue).toContain('usePaintLink: !config.gear.jersey.usePaintLink');
    expect(roleVue).toContain('const paintColors = computed(() => {');
    expect(roleVue).toContain(':value="draft.gear.jersey.primaryOverride || \'#E9E7E2\'"');
    expect(roleVue).toContain('data-testid="role-paint-link-preview"');
  });

  it('形象库 CRUD / 存储回读 / JSON 导出导入 / 分享 #b=&a= 双段', () => {
    for (const id of [
      'role-library-card',
      'role-count',
      'role-avatar-list',
      'role-avatar-load',
      'role-avatar-rename',
      'role-avatar-default',
      'role-avatar-delete',
      'role-export',
      'role-import',
      'role-copy-json',
      'role-share-copy',
      'role-share-input',
      'role-share-import',
      'role-json-textarea'
    ]) {
      expect(roleVue).toContain(id);
    }
    // 预览机位 tab 由 v-for 生成三态 testid：role-preview-camera-{follow,front,firstPerson}
    expect(roleVue).toContain('role-preview-camera-');
    expect(roleVue).toContain('v-for="mode in RIDER_CAMERA_MODES"');
    expect(roleVue).toContain("previewMode = ref<RideCameraMode>('follow')");
    expect(roleVue).toContain('createAvatarStore()');
    expect(roleVue).toContain('avatarStore.exportJson()');
    expect(roleVue).toContain('avatarStore.importJson(text)');
    expect(roleVue).toContain('buildShareHash(appStore.getState(), cloneConfig(draft.value))');
    expect(roleVue).toContain('parseShareHash(extractHash(text))');
    expect(roleVue).toContain("createAvatarSmart(parsed.avatar, '分享形象')");
    expect(roleVue).toContain('window.prompt');
    expect(roleVue).toContain("appStore.setFrame(bike.frameId)");
    expect(roleVue).toContain("avatarStore.setActiveAvatar(id)");
    expect(roleVue).toContain('avatarStore.setDefaultAvatar(id)');
    expect(roleVue).toContain('avatarStore.deleteAvatar(id)');
  });

  it('需求8 照片生成形象：本机管线可用，且无任何上传/摄像头路径（隐私红线）', () => {
    expect(roleVue).toContain('data-testid="role-privacy-note"');
    expect(roleVue).toContain('照片 / 视频仅本机处理，不上传不落盘');
    // 需求8 新契约：本机 file input 管线开放（jpg/png/webp ≤10MB；视频 mp4/webm/mov ≤60s）
    expect(roleVue).toContain('data-testid="role-photo-card"');
    expect(roleVue).toContain('data-testid="role-photo-pick"');
    expect(roleVue).toContain('data-testid="role-photo-pick-video"');
    expect(roleVue).toContain('data-testid="role-photo-confirm"');
    expect(roleVue).toContain('data-testid="role-photo-estimate"');
    expect(roleVue).toContain("from '../../lib/photo-heuristics'");
    expect(roleVue).toContain('estimateAvatarFromPhoto');
    expect(roleVue).toContain('sharpnessScore');
    expect(roleVue).toContain('validateFrameSharpness');
    expect(roleVue).toContain("'image/jpeg,image/png,image/webp'");
    expect(roleVue).toContain("'video/mp4,video/webm,video/quicktime'");
    // uni-app H5 不支持模板 file input（编译成 uni-input），改为点击时动态创建
    expect(roleVue).toContain("input.type = 'file'");
    expect(roleVue).toContain("createElement('input')");
    // 隐私红线：仅本机内存处理——禁 uni.chooseFile / uni.uploadFile / 上传 / 摄像头
    expect(roleVue).toContain('不上传');
    expect(roleVue).not.toContain('uni.chooseFile');
    expect(roleVue).not.toContain('uploadFile');
    expect(roleVue).not.toContain('getUserMedia');
    expect(roleVue).not.toContain('XMLHttpRequest');
    // 原始像素即用即弃：确认入库/放弃/离开页面均释放
    expect(roleVue).toContain('releasePhotoResources');
    expect(roleVue).not.toContain('<textarea');
  });

  it('骑手档案与视点偏好写回 lib store，3D 预览同序接线', () => {
    for (const id of ['role-rider-create', 'role-rider-load', 'role-rider-rename', 'role-rider-default', 'role-rider-delete', 'role-rider-prefs']) {
      expect(roleVue).toContain(id);
    }
    expect(roleVue).toContain('createRiderStore()');
    expect(roleVue).toContain('riderStore.createRider(');
    expect(roleVue).toContain('riderStore.updateRider(');
    expect(roleVue).toContain('riderStore.setCurrentId(');
    expect(roleVue).toContain('riderStore.setDefaultRider(');
    expect(roleVue).toContain('riderStore.deleteRider(');
    expect(previewVue).toContain('bike.mount(host)');
    expect(previewVue).toContain('bike.setRiderAvatar?.(props.avatar)');
    expect(previewVue).toContain('bike.setRiderPrefs?.');
    expect(previewVue).toContain('bike.setRideMode(true)');
    expect(previewVue).toContain('bike.setRideCameraMode?.(props.cameraMode)');
    expect(previewVue).toContain('bike.rideTick(dt, { throttle: false, brake: false, sway: false })');
    expect(previewVue).toContain('bike?.dispose()');
  });
});
