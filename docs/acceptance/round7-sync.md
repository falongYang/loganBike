# Round 7 · wave B — 同步 + 角色页 + HUD 三态相机（uniapp 交付）

> 代理：uniapp-sync-waveb2 ｜ 写域：`apps/uniapp/src/lib/**`、`pages/role/role.vue`、`pages/hud/hud.vue`（仅相机三态 + 第一人称精简 HUD）、`components/Avatar*.vue`、`tests/role-*.test.ts`、`tests/sync-*.test.ts`、`tests/hud-regression.test.ts`（仅相机断言）、本报告。
> 根 `src/**`、根 `tests/**`、`docs/spec/**`、`tools/**`、`App.vue`、`pages.json` 与其它页面均未改动；未执行 git / 启停服务 / uni build / 装包（仅运行 `npx tsc --noEmit`、`vitest`、node 读文件与 `@vue/compiler-sfc` 模板编译校验）。

## 1. 同步文件与 diff 摘要

apps/uniapp/src/lib 按根 `src/` **最新工作区版本**（含需求 8 角色系统 f44d36a 与随后队友在 21:06 前后继续落入根 `src/bikeScene.ts` 的骑行相机第二轮修改）覆盖；每个文件首行保留搬运注释，其余正文与根 `src/` 逐字节一致（md5 校验，去首行后 SAME）。

| 文件 | 行数 | md5（根正文 = uniapp 去首行） | 内容摘要 |
|---|---|---|---|
| `bikeScene.ts` | 2850 | `3ef68a75…` SAME | 三态骑相机（`RIDE_CAMERA_MODES` / `nextRideCameraMode` / `rideCameraModeFromIndex` / `setRideCameraMode`，0.8s smoothstep，follow FOV 40–52°、front、firstPerson 头部锚点/把位/坡度俯仰/ripple）；骑手网格 `buildRider`、`setRiderAvatar`/`setRiderPrefs`/`getRiderAnchor`、第一人称隐藏头部、摇车姿态；摄影棚 `focus/focusStudio` 含车体五组 + 人物四机位 `riderFull/riderFace/riderLeg/riderOnBike`（`tweenCamera` 0.65s，reducedMotion 硬切）；相机第二轮：`rideFollowFov`/`rideOvertakeReturnFactor`/`rideStemEndLocal`/`riderHeadAnchorLocal`/`rideFirstPersonForwardCalibration` 等。 |
| `types.ts` | 284 | `076618cd…` SAME | `AvatarConfig/AvatarRecord/BodyParams/HeadParams/GearParams/JerseyParams`、`RiderProfile/RiderViewPrefs/RideCameraMode`、`RIDER_CAMERA_MODES`、`RiderFocusPart` 并入 `StudioFocusPart`、`BikeSceneAPI.setRideCameraMode/setRiderAvatar/setRiderPrefs/focusStudio…`。 |
| `riders.ts` | 250 | `cfc32445…` SAME | 人物档案库（键 `logan-cycling-riders-v1` / 当前 `logan-cycling-riders-current`，上限 8、名字 ≤16，默认人物唯一，CRUD + 回读）。 |
| `avatar.ts` | 691 | `9af67e14…` SAME | **新建**：形象参数 clamp/normalize/validate、3 预设（`preset-logan-club` 默认 / `preset-sprint-ace` / `preset-endure-veteran`）、`createAvatarStore`（键 `logan-cycling-avatars-v1`，上限 8，满额淘汰最早非默认、默认不可删、setDefault 唯一、export/import JSON、跨实例回读）、形象段 `#a=` 编解码（名字不入串，数值 63 级量化）。 |
| `share.ts` | 133 | `23675c3b…` SAME | `buildShareHash(state, avatar?)` 输出 `#b=…[&a=…]`；`parseShareHash(hash)` → `{bike, avatar, hasAvatarSegment}`；paint 颜色解码小写，`decodeAvatarConfig` 的 name 恒为空串。 |
| `store.ts` | 346 | `f42a49b5…` SAME | 根 store 同步（undo 等既有改动）。 |
| `catalog.ts` | 493 | `68905073…` SAME | 根 catalog 同步（文件自带说明注释）。 |

`runtime.ts`（导出 `appStore` 与 `createBikeScene`）与 `rideEnv.ts` 未变，未覆盖。

**同步依据**：`git show f44d36a --stat` 列出的 `src/avatar.ts`、`src/riders.ts`、`src/bikeScene.ts`、`src/types.ts`、`src/share.ts` 及 `src/store.ts`；测试中发现根 `src/bikeScene.ts`、`src/types.ts`、`src/ui.ts`、`tests/rideCamera.test.ts` 在 f44d36a 之后又有未提交增量（相机第二轮），因此按"根 src 最新版本"重新同步并重拷 `role-rideCamera.test.ts`。

## 2. 测试文件（apps/uniapp/tests）

| 文件 | 项数 | 来源 / 说明 |
|---|---|---|
| `role-avatar.test.ts` | 11 | 复制根 `tests/avatar.test.ts`，`sed` 适配 import 为 `../src/lib/…` |
| `role-riders.test.ts` | 12 | 复制根 `tests/riders.test.ts`，适配 import |
| `role-rideCamera.test.ts` | 38 | 复制根 `tests/rideCamera.test.ts`（含第二轮新增 150 行），适配 import |
| `role-share.test.ts` | 5 | 复制根 `tests/share.test.ts`，适配 import |
| `role-logic.test.ts` | 20 | **新增**：P0 常量/范围、身高/体重指数/四肢比例/体型三滑杆 clamp 与 NaN 回落、五官滑块 clamp、名字 ≤24 截断与无效枚举/颜色回落、`normalizeAvatarHex`、`validateAvatarConfig` 严格校验、3 预设 id/name/默认唯一、`#b=&a=` 往返（量化容差 ±1~2、幂等、无 `a=` 段时 `hasAvatarSegment=false`）、存储键隔离（形象仅写 `logan-cycling-avatars-v1`；骑手两键独立；无关键不被触碰）、首次种子、刷新回读、损坏存储恢复、上限 8 淘汰最早非默认且保护默认、默认不可删/设默认后删旧、删当前后 active 回默认、重命名截断、export/import JSON（对象 + 数组、非法条目 skipped、lib 导入不校验上限）、`createAvatarStore` 同 storage 上不污染骑手键。 |
| `sync-hud-camera.test.ts` | 12 | **新增源码契约测试**：HUD 三态接线（`cycleCamera` / `KeyC` / 无 `camIndex` / 无旧两态 `setRideCamera?.` / `setRideCameraMode` / 文案与 `data-camera-mode` / `applyRiderSetup` 调 rider+avatar+prefs+defaultCamera）；`minimalHud` 与根属性 `:class="{'hud-minimal': minimalHud}"`；第一人称仅 speed/hr/energy 与 cadence/power `v-if="!minimalHud"` 隐藏；8 个卡片 `v-if="!minimalHud"` 标记；F-NEW-004/006/012 与既有 testid（`hud-achievement`、`hud-weather-switch`、`hud-wind-alert`、`hud-wet-alert`、`HudRideCompare`、`hud-top-row`、`hud-speed/hr/cadence/power`、`hud-toggle` 等）保留；角色页全部 P0 testid、预设/随机、分享双段与 JSON 导入导出、隐私无上传入口、骑手偏好、`AvatarPreview` 真实 lib API（mount / setRiderAvatar / setRiderPrefs / setRideMode / setRideCameraMode / rideTick / dispose）。 |
| `hud-regression.test.ts` | 18 | 仅相机相关最小适配：断言改为 `nextRideCameraMode(cameraMode.value)`、`bike.setRideCameraMode?.(next)`、`CAMERA_LABELS` 三项、`hud-camera`、`:data-camera-mode="cameraMode"`、`KeyC → cycleCamera();`。其余断言未动。 |

## 3. role 页（`apps/uniapp/src/pages/role/role.vue` + `components/AvatarPreview.vue` + `components/AvatarJsonBox.vue`）

占位页整页重写（1874 行；沿用 `page` / `ui-card` / `ui-card-title` / `ui-sub` 既有壳类与页头返回按钮；复用 `LbSlider`、`LbToast`、`showToast`、`PaintTextField`、`PaintColorField`；未改任何既有组件）。

**3D 预览（按根 lib 真实可用路径，不臆造 API）**：`bikeScene.ts` 的骑手网格仅在试骑模式可见（`setRideMode(true)`），且第一人称/跟拍/前方由 `setRideCameraMode` 驱动、逐帧推进靠 `rideTick`。`AvatarPreview.vue` 因此挂载真实 `createBikeScene` 到 `host`：`update(state)` → `setRiderAvatar(当前 draft)` → `setRiderPrefs({handedness, posture, defaultCamera: cameraMode})` → `setRideWeather('sunny')` → `setRideMode(true)` → `setRideCameraMode(props.cameraMode)`；rAF 循环 `rideTick(dt, {throttle:false, brake:false, sway:false})`（骑手随踏频做踩踏/呼吸，不位移，避免冲出预览框）；分 `watch` 深监听 `avatar.body/head/gear`（改名不重建骑手）、`cameraMode`、`active` 由 role 页 `onShow/onHide` 控制，`onUnmounted` `dispose()`。预览卡提供三态视角 tab（`role-preview-camera-follow/front/firstPerson`，同步 `previewMode`），复用根场景相机，不写额外 API。

| P0 项 | 状态 | 实现 / testid |
|---|---|---|
| 3D 预览（真实试骑场景 + 骑手网格 + 三态视角） | done | `AvatarPreview.vue`（`role-preview-stage`、`role-preview-caption`）+ `role-preview-card`、`role-preview-modes`、`role-preview-camera-{mode}`、`role-preview-current`；备注：试骑场景视角为骑行三态，非摄影棚 `focusStudio` 预设（见 §6 AC-V）。 |
| 名字 ≤24 | done | `role-name`（`maxlength=24`、`role-name-count` 实时计数，`normalizeAvatarConfig` 再截断兜底） |
| 脸型 6 | done | `role-face-options` + `role-face-{v}`（`FACE_SHAPES`） |
| 发型 8 | done | `role-hair-options` + `role-hair-{v}`（`HAIR_STYLES`） |
| 肤色色卡 | done | `role-skin-swatches` + `role-skin-{index}`、`role-skin-value`（`SKIN_TONES`） |
| 发色色卡 | done | `role-haircolor-swatches` + `role-haircolor-{index}`、`role-haircolor-value`（`HAIR_COLORS`） |
| 眉滑块（粗/角/高） | done | `role-brow-thickness`、`role-brow-angle`、`role-brow-height` + `-value` |
| 眼滑块（大小/间距/眼睑） | done | `role-eyes-size`、`role-eyes-spacing`、`role-eyes-lidfold` + `-value` |
| 鼻滑块（宽/长） | done | `role-nose-width`、`role-nose-length` + `-value` |
| 嘴滑块（宽/曲） | done | `role-mouth-width`、`role-mouth-curve` + `-value` |
| 身高 150–200 | done | `role-height` + `role-height-value`（`BODY_HEIGHT_MIN/MAX`） |
| 体重指数 | done | `role-weight` + `role-weight-value`（0–100） |
| 体型三滑杆（合计 100） | done | `role-shape-slim/athletic/sturdy` + `-value`；调一项按原比例重分配其余两项，保持总和 100 |
| 四肢比例 0.9–1.1 | done | `role-arm-ratio`、`role-leg-ratio` + `-value`（step 0.01） |
| 头盔 5 | done | `role-helmet-options` + `role-helmet-{v}` |
| 骑行服款式 3 | done | `role-jersey-options` + `role-jersey-{v}` |
| 「与涂装联动」开关 + primary/secondary/accent 随 store 涂装变色 | done | `role-paint-link`（`togglePaintLink`：开启时 `paintColors` 由 `appStore.getState().paint`（车架/前轮/后轮/套件/涂装）计算并写入三 override；关闭时保留当前 override 进入三色卡手调；`role-paint-link-preview` 三色实时色条、`role-paint-link-hint` 说明来源；`role-overrides` 内 `role-override-primary/secondary/accent` 为 `PaintColorField`） |
| 手套 | done | `role-gloves-options` + `role-gloves-{v}`（3 种：none/短指/全指，含"不戴"） |
| 鞋 | done | `role-shoes-options` + `role-shoes-{v}`（3 种） |
| 预设 3 个（logan-club 默认 / sprint-ace / endure-veteran） | done | `role-presets` + `role-preset-{logan-club|sprint-ace|endure-veteran}`；点选即载入 draft 预览，未写库（需「新建形象」保存）；默认仍为 `preset-logan-club` |
| 随机 | done | `role-random`：在合法范围内随机 clamp 生成（含 6 脸型/8 发型/5 头盔/3 骑行服/3 手套/3 鞋/色卡/滑块/身高/体重/体型/四肢），自动命名「随机形象 N」，落库走 `createAvatarSmart` |
| 形象库上限 8 + 新建 | done | `role-create`：`avatarStore.createAvatar(draft, name)`；`lib` 满额时优先淘汰最早非默认（默认受保护），页面 `createAvatarSmart` 对比前后 ids 识别被淘汰者，`evictionNote` 提示「形象库上限 8，已自动淘汰最早的「X」」；`role-count` 显示 `n/8` |
| 载入 | done | `role-avatar-load`：`avatarStore.setActiveAvatar(id)` + draft 回填 + 预览刷新 |
| 重命名 | done | `role-avatar-rename`：`window.prompt` → `avatarStore.updateAvatar(id,{name})` + `showToast` |
| 删除 | done | `role-avatar-delete`：`avatarStore.deleteAvatar(id)`；默认形象拒绝并 toast；删除当前后 active 自动回默认（lib 保证） |
| 设为默认 | done | `role-avatar-default`：`avatarStore.setDefaultAvatar(id)`（全局唯一） |
| 导出 JSON | done | `role-export`：`avatarStore.exportJson()` → 写入 `role-json-textarea`；`role-copy-json` 复制到剪贴板（`navigator.clipboard.writeText` + 隐藏 textarea `execCommand` 回退）+ toast |
| 导入 JSON | done | `role-import`：读 `role-json-textarea` → `avatarStore.importJson(text)` → 结果 `{imported, skipped}` toast；新增项 id 由 lib 生成、不成为默认；导入不截断到 8（`role-count` 超过 8 时提示手动删除） |
| 刷新后从 `logan-cycling-avatars-v1` 回读 | done | 页面只通过 `createAvatarStore()`（storage 缺省取 localStorage），不直接读写 key；`role-logic.test.ts` 用同一 storage 新建 store 验证回读 + 损坏 JSON 恢复 |
| 照片/视频上传入口不开放 + 隐私说明、无死入口 | done | `role-privacy-card` / `role-privacy-note`：文案说明当前仅支持本地参数化捏脸、JSON 与链接分享，不上传照片或视频、不采集人脸、不调用摄像头，形象只存本机 localStorage（`logan-cycling-avatars-v1`），清除站点数据重置为 3 预设；页面无 `input`/`textarea` 标签（JSON 框为 `AvatarJsonBox` render 函数组件）、无 `type="file"`、无 `getUserMedia`、无「选择照片/选择视频」按钮或可点死入口（`sync-hud-camera.test.ts` 断言） |
| 骑手档案与视点偏好（附带，消费 `riders.ts`） | done | `role-rider-card`：`role-rider-create/load/rename/default/delete/prefs`、`role-rider-handedness-*`、`role-rider-posture-*`、`role-rider-camera-*`；HUD 开局 `applyRiderSetup` 读 `avatarStore` 当前/默认形象 + `riderStore.getCurrent()` 的 `handedness/posture/cameraDefault` 应用到场景 |

## 4. 分享链接 `#b=&a=` 双段

- `role-share-copy`：`buildShareHash(appStore.getState(), normalize(clone(draft)))` → `location.origin + pathname + hash` → 剪贴板 + `showToast`；`role-share-output` 显示当前链接（`<text>` 可选中）。
- `role-share-input`（`AvatarJsonBox` 可粘贴）+ `role-share-import`：`extractHash(text)`（接受完整 URL、裸 `#…` 或不带 `#` 的 `b=…`）→ `parseShareHash` → 还原 bike（`appStore.setFrame`、前/后轮 `setWheel`、`setGroupSet`、`setPaint`）并以 `showToast` 报告导入结果，链接回显更新到 `role-share-output`；有 `a=` 段时 `parsed.avatar` 经 `createAvatarSmart` 以「分享形象」落库并设为当前，无 `a=` 段仅还原车；无效链接 toast 失败原因。
- 编码/解码往返与量化容差由 `src/lib/share.ts` 实现；`role-logic.test.ts`（3 项分享测试）与 `role-share.test.ts`（5 项，源自根测试）验证；页面 import 侧额外以 `role-share.test.ts` 同源逻辑断言「分享形象」命名落库。

## 5. HUD 三态相机与第一人称精简 HUD（`pages/hud/hud.vue`）

**三态相机**
- `hud-camera` 按钮点击 `cycleCamera()`，键盘 `C`（`KeyC`）同样 `cycleCamera()`（`sync-hud-camera.test.ts` 断言 `KeyC → cycleCamera();`）；`cycleCamera` 内部 `nextRideCameraMode(cameraMode.value)`（follow→front→firstPerson→follow，lib `RIDER_CAMERA_MODES` 顺序）并 `bike.setRideCameraMode?.(next)`；两入口共用同一 `cameraMode` ref，状态一致（AC-S.4）。
- 逐帧以 `rideTick` 返回的 `telemetry.camera` 经 `rideCameraModeFromIndex` 回写 `cameraMode`（场景因 `reducedMotion` 硬切或补间中途切回时页面按钮文案同步）；删除了旧的 `camIndex` 两态逻辑，不再调用两态 `setRideCamera`。
- 按钮 `:data-camera-mode="cameraMode"`，文案 `🎥 相机 {{ CAMERA_LABELS[cameraMode] }}`（跟拍/前方/第一人称）；提示 `hud-camera-hint`：「↑ 加速 · ↓ 刹车 · 空格 摇车 · C 切相机（跟拍→前方→第一人称）· Esc 返回装车」。
- 开局 `toggleRide` 开始分支 `setRideMode(true)` 后 `applyRiderSetup()`（`avatarStore` 取 active/默认形象 → `setRiderAvatar`；`riderStore.getCurrent()` 的 `handedness/posture/cameraDefault` → `setRiderPrefs`；`setRideCameraMode(defaultCamera)`；`cameraMode = defaultCamera`；无档案时回退 follow/right/auto）；结束分支 `setRideMode(false)` 后 `cameraMode='follow'`；`onReady` 的 `pageActive` 激活分支同样 `applyRiderSetup()`；`beginRideTracking` 重置 `cameraMode='follow'`。
- 过渡（0.8s±0.05s smoothstep、位置与 target 同步、FOV 与位置共用 t）与 reducedMotion 硬切由根 `bikeScene.ts` 实现，`role-rideCamera.test.ts` 38 项覆盖其纯函数/状态测试。

**第一人称精简 HUD（AC-1.5）**
- 新增 `const minimalHud = computed(() => riding.value && cameraMode.value === 'firstPerson')`；根 view `:class="{ 'hud-minimal': minimalHud }"` `:data-camera-mode="cameraMode"` `:data-hud-minimal="minimalHud"`。
- 遥测卡 `:data-minimal="minimalHud"`；第一人称只保留 `hud-speed-cell`（速度）、`hud-hr-cell`（心率）与新增 `hud-energy-cell`/`hud-energy`（能量 = `telemetry.energy.toFixed(0)`）；`hud-cadence-cell`、`hud-power-cell` 加 `v-if="!minimalHud"` 隐藏。
- 第三人称完整 HUD；第一人称隐藏：`hud-top-row`（成绩条/天气/时钟）、`hud-gauge-card`（里程环）、`hud-env-card`（天气/侧风/湿滑条）、`hud-weather-switch`、`hud-wind-alert`、`hud-wet-alert`、`hud-map-card`、`HudRideCompare`（`v-if="!minimalHud"`，同一渲染周期生效、无 DOM 残留；`hud-camera` 按钮与 `hud-camera-hint` 保留以便切回）。
- **F-NEW-004/006/012 未破坏**：`hud-enrich` 成绩/对比/成就（`hud-achievement` 等）/天气/侧风/湿滑提示与既有 testid 全部保留（仅对其中卡片加 `v-if="!minimalHud"`，第三人称仍渲染；`hud-regression.test.ts` 18 项全过）。

## 6. 规格 AC 清单（§5 视角与人物管理规格 · 角色形象系统）

> 归属说明：**lib** = 根 `src/` 已完成并有单测/代码证据（本波同步到 uniapp lib，测试在 `role-*.test.ts`）；**page** = 本波 uniapp 实现；**后续/UNKNOWN** = 需要动态采样、真机目检或不在本波写域。

| AC | 状态 | 归属 / 证据 |
|---|---|---|
| AC-1.1 第一人称画面可见把横/缠带与前轮上缘（截帧目检） | partial | lib：`rideFirstPerson*` 视点/姿态与第一人称视野计算在根 `bikeScene.ts`；截帧人工目检需真机/渲染环境 → **后续动态验收** |
| AC-1.2 视点与 `stemEnd` 水平偏差 ≤0.06m，换车架随几何移动 | done(lib) | lib：`riderHeadAnchorLocal`/`rideStemEndLocal` 锚点随车架几何；根 `src/bikeScene.ts` 测试（`role-rideCamera.test.ts`）注解覆盖 |
| AC-1.3 坡度 ±2% 俯仰 0.8°±0.1°、ripple ≤0.3°，90rpm 目检 | partial | lib：`rideFirstPersonPitchDeg(gradeDeg, …)` 纯函数与单测；90rpm 抖屏目检 **次轮真机** |
| AC-1.4 第一人称头部网格不可见、手臂/膝可见 | done(lib)（目检后续） | lib：`applyRiderHeadVisibility` 在第一人称隐藏头部网格；可见性目检 → 真机 |
| AC-1.5 第一人称 HUD 只显示速度/心率/能量；第三人称完整；切换一帧内生效无残留 | **done**（page） | page：`minimalHud` + 上述 `v-if`；`sync-hud-camera.test.ts` + `hud-regression.test.ts` 断言 |
| AC-3.1 跟拍 `1 - exp(-dt·4)` 收敛、急刹 1.5s 稳定无过冲 | done(lib)（动态采样后续） | lib：`bikeScene.ts` 跟拍相机；动态性能采样需真机 |
| AC-3.2 FOV 0→vmax 连续 40→52°，相邻帧 ≤1° | done(lib) | lib：`rideFollowFov` 等纯函数；`role-rideCamera.test.ts` 覆盖 |
| AC-3.3 摇车侧摆 ≤0.3m 且同频 | done(lib)（目检后续） | lib：`rideFirstPersonSwayOffset`/相机摆动系数 |
| AC-3.4 超车镜头 1.2s 内完成、20s 不重触、reducedMotion 不触发 | done(lib) | lib：`rideOvertakeReturnFactor` 等 + 单测 |
| AC-S.1 过渡 0.8s±0.05s smoothstep，位置与 target 同步，无跳帧 | done(lib)（性能采样后续） | lib：三态相机 tween；逐帧渲染 `role-rideCamera.test.ts` 状态断言；帧间隔 >33ms 空洞需真机性能采样 |
| AC-S.2 FOV 过渡与位置共用同一 t，40↔72 无突变 | done(lib) | lib：相机补间同时插值 position/target/fov |
| AC-S.3 切换前后 speed/dist/energy/hr 连续、speed 差 ≤0.5km/h、dist 单调不减 | done(lib) | lib：遥测独立于相机状态，切换不改遥测；单测覆盖 |
| AC-S.4 `C` 键与 HUD 按钮按 follow→front→firstPerson 循环且两入口一致 | **done**（page + lib） | page：`cycleCamera` 单入口绑定按钮与 `KeyC`；lib：`nextRideCameraMode`；`sync-hud-camera.test.ts` + `hud-regression.test.ts` |
| AC-S.5 两视角导出 PNG 非空、录制中切换 WebM 可播放含两段 | **missing**（后续） | 不在本波写域：录制/导出模块由后续/负责人接线并验证 |
| AC-S.6 prefers-reduced-motion 硬切 ≤1 帧、无补间 | done(lib)（真机后续） | lib：`matchMedia('(prefers-reduced-motion: reduce)')` → `reducedMotion` 分支直接 `camera.position.copy` + `controls.target.copy`；需真机 setting 验证 |
| AC-V.1 四 rider 预设经 `tweenCamera` 0.65s 到位、拖拽可打断 | partial | lib：`focusStudio('riderFull'/'riderFace'/'riderLeg'/'riderOnBike')` + `tweenCamera(duration 0.65, smoothstep, reducedMotion 硬切)` 已实现（根 `bikeScene.ts` + `src/ui.ts` 桌面端 `bike.focusStudio?.(part)` 调用）；**uniapp role 页**本波预览走真实试骑三态相机，未接 `focusStudio` 四机位 → 移动端接线与拖拽打断控件为后续；无根自动化测试覆盖该段 |
| AC-V.2 人物编辑面板预览位切换后 3D 视图与所选预设 target 一致 | **missing/后续** | 同上：role 页预览位是骑行三态（跟随/前方/第一人称），非摄影棚 `riderFull/Face/Leg/OnBike` 预设；如需对照摄影棚 target，后续在 role 预览接入 `focusStudio` 预设并补单测 |
| AC-R.1 cadence 90rpm 同侧脚踏 0.667s±0.03s 过下止点、腿部 IK 不穿模 | partial | lib：踏频联动踩踏角与腿部 IK 在根 `bikeScene.ts`（骑手动画随 `rideTick` 踏频）；时长统计与穿模目检 **后续真机** |
| AC-R.2 摇车臀部离鞍、躯干前倾、松开 1s 内回坐 | done(lib)（目检后续） | lib：`sway` 驱动摇车姿态；目检后续 |
| AC-R.3 三天气骑手材质明暗（sunny 基准 / dusk ×0.85 / rain 湿感） | done(lib)（截图对比后续） | lib：`setRideWeather` 骑手材质分支；截图对比后续 |
| AC-R.4 RiderProfile CRUD 新建→编辑→设默认→删默认→自动接替；刷新回读一致 | **done(lib + page)** | lib：`riders.ts`（`role-riders.test.ts` 12 项）；page：`role-rider-*` 全流程 + `applyRiderSetup` 消费；不丢当前骑手（`RIDER_CURRENT_KEY`） |
| AC-R.5 体型 150→195 第一人称视点随骑手升高上移 ≥0.15m、不穿模 | done(lib)（目检后续） | lib：`riderHeadAnchorLocal` 依 `body.heightCm` 上移；`role-rideCamera.test.ts` 含体型相关断言；目检后续 |
| AC-R.6 爆炸视图下 riderGroup 不可见，full/detail 恢复 | done(lib)（真机后续） | lib：`buildRider`/`setViewMode` 可见性分支与 `focusStudio` 的 exploded 处理；需 3D 真机确认 |
| 角色形象 P0（AvatarConfig/3 预设/形象库/JSON/分享 `a=`） | **done**（lib + page） | lib：`avatar.ts`、`share.ts`；page：role 页全部字段与库操作；`role-avatar.test.ts`、`role-logic.test.ts`、`role-share.test.ts`、`sync-hud-camera.test.ts` |
| 角色形象 P1（照片启发式）/ P2（视频、本地 AI、云端） | **missing（按分期不在本轮）** | 规格 P0 仅参数化 + 形象库；页面隐私卡已置前说明不开放，无死入口 |

## 7. 新增 / 涉及 testid 清单

**role.vue（静态）**：`page-role`、`role-preview-card`、`role-preview-modes`、`role-preview-current`、`role-presets`、`role-create`、`role-random`、`role-library-card`、`role-count`、`role-avatar-list`、`role-avatar-item`、`role-avatar-load`、`role-avatar-rename`、`role-avatar-default`、`role-avatar-delete`、`role-avatar-default-badge`、`role-avatar-active-badge`、`role-editor-card`、`role-editing-name`、`role-name`、`role-name-count`、`role-face-options`、`role-hair-options`、`role-skin-swatches`、`role-skin-value`、`role-haircolor-swatches`、`role-haircolor-value`、`role-brow-thickness(-value)`、`role-brow-angle(-value)`、`role-brow-height(-value)`、`role-eyes-size(-value)`、`role-eyes-spacing(-value)`、`role-eyes-lidfold(-value)`、`role-nose-width(-value)`、`role-nose-length(-value)`、`role-mouth-width(-value)`、`role-mouth-curve(-value)`、`role-height(-value)`、`role-weight(-value)`、`role-shape-slim(-value)`、`role-shape-athletic(-value)`、`role-shape-sturdy(-value)`、`role-arm-ratio(-value)`、`role-leg-ratio(-value)`、`role-helmet-options`、`role-jersey-options`、`role-paint-link`、`role-paint-link-hint`、`role-paint-link-preview`、`role-overrides`、`role-override-primary`、`role-override-secondary`、`role-override-accent`、`role-gloves-options`、`role-shoes-options`、`role-rider-card`、`role-rider-count`、`role-rider-list`、`role-rider-item`、`role-rider-create`、`role-rider-load`、`role-rider-rename`、`role-rider-default`、`role-rider-delete`、`role-rider-prefs`、`role-share-card`、`role-share-copy`、`role-share-output`、`role-share-input`、`role-share-import`、`role-json-card`、`role-json-textarea`、`role-export`、`role-copy-json`、`role-import`、`role-privacy-card`、`role-privacy-note`。
**role.vue（动态 v-for）**：`role-preview-camera-{follow|front|firstPerson}`、`role-preset-{logan-club|sprint-ace|endure-veteran}`、`role-face-{v}`（6）、`role-hair-{v}`（8）、`role-skin-{index}`、`role-haircolor-{index}`、`role-helmet-{v}`（5）、`role-jersey-{v}`（3）、`role-gloves-{v}`（3）、`role-shoes-{v}`（3）、`role-rider-handedness-{v}`、`role-rider-posture-{v}`、`role-rider-camera-{v}`。
**AvatarPreview.vue**：`role-preview-stage`、`role-preview-caption`。
**hud.vue（新增）**：`hud-energy-cell`、`hud-energy`、`hud-camera-hint`；已有 `hud-camera` 增加 `:data-camera-mode`；根 view 增加 `data-camera-mode` / `data-hud-minimal` 属性（非 testid）。

## 8. 样式硬规则自检（role.vue / AvatarPreview.vue / AvatarJsonBox.vue / hud.vue）

- `font-size` 全部 ≥20rpx（最小 20rpx 的徽标/计数/色值）；无非法 `border-radius`（仅 12/16/20rpx、50%、999rpx）；全部 `box-shadow` 含 `var(--lb-e1..e4)`；全部 `transition` 时长仅 120/180ms 且缓动 `var(--lb-ease-out)`；无 `#ee443a/#ff625a/#ff756e/#8fb8e8`。
- 所有引用的 `--lb-*` token 均在 `App.vue` 定义（缺 token 列表为空）；`AvatarJsonBox` 占位符色由 `--lb-text-3` 改为 `--lb-text-2` 以确保占位文本对比度 ≥4.5:1；主按钮使用 `--lb-brand-deep` (#9f211b) + 白字（≈7.7:1）。
- 新增可点元素均带 `:active` 与 `:focus-visible`（`.btn`、`.swatch`、`.toggle`、`.row-action`；滑杆/输入复用 `LbSlider`/`PaintTextField`/`PaintColorField`/`AvatarJsonBox` 自带 focus-visible）；提示统一用 `showToast` + 页尾 `<LbToast />`，未改 `toast.ts`。

## 9. 验证命令与结果（最终一轮 2027-01-02 21:18）

```
cd apps/uniapp && npx tsc --noEmit          → exit 0（无输出错误）
../../node_modules/.bin/vitest run --config tests/vitest.config.ts
→ Test Files 16 passed (16) ｜ Tests 271 passed (271) ｜ Duration 2.86s
  含 hud-regression 18、role-avatar 11、role-riders 12、role-rideCamera 38、role-share 5、
  role-logic 20、sync-hud-camera 12 及原有 workshop/paint/fitting/compatibility/rideRecords/undo/dataExport/garageExtras 等（undo.test.ts 已随队友修复通过）。
```

SFC 模板编译（`vue/compiler-sfc`，仅作语法校验）：`role.vue` templateErrors 0、`AvatarPreview.vue` 0、`hud.vue` 0。
lib 同步校验：7 个文件去首行搬运注释后 md5 与根 `src/` 一致。
未运行 uni build / H5 构建 / 真机（按写域禁令）；页面模板中的 uni-app 模板表达式未走编译产物验证，仅 compiler-sfc 解析通过。

## 10. 遗留 / 风险（交后续）

1. **真机/渲染目检类 AC**：AC-1.1/1.3/1.4 目检、AC-3.1/3.3 动态采样、AC-R.1 踏频与 IK、AC-R.2/3/5/6 目检/截图、AC-S.1 帧间隔性能采样、AC-S.6 reducedMotion 真机 setting —— 需真机/浏览器渲染环境验收，本代理仅完成静态/单测/模板编译证据。
2. **AC-S.5 导出 PNG/WebM 与录制中切视角**：不在本波写域，待录制/导出负责人验证。
3. **AC-V.1/V.2（摄影棚人物机位）**：根 lib `focusStudio` 已提供 `riderFull/riderFace/riderLeg/riderOnBike`（tween 0.65s）与 `types.ts` 的 `RiderFocusPart`，但 uniapp role 页预览本波采用真实试骑三态相机（骑手仅在 `setRideMode(true)` 可见、场景以 `rideTick` 驱动），未接 `focusStudio` 四机位；若验收要求 role 预览位与摄影棚预设 target 一致，后续在 `AvatarPreview` 增加 studio 模式（非试骑）接 `focusStudio` 并补单测。根 `tests/rideCamera.test.ts` 目前未覆盖该预设段，建议补测。
4. **`focusStudio` 与 `AvatarPreview` 的双重可见性前提**：`bikeScene` 骑手网格在非试骑模式默认隐藏，后续若改用 studio 预览需处理 `riderGroup.visible`（参考 `focus()` 内已对 rider 预设临时显示、exploded 除外）。
5. **导入 JSON 不截断到 8**：lib `importJson` 按规格不校验上限；role 页在 `role-count` 超 8 时显示提示并引导手动删除，但未自动淘汰（避免静默丢失用户数据）。若产品要求导入时强裁，需在 `avatar.ts` 与根测试侧另行决策。
6. **名为 `role-*` 的测试中 `role-avatar/share/riders/rideCamera` 为根测试的搬运副本**：根 `src/` 若再前进需重新同步（本波按 21:06 根工作区最新；同步时根 `src/bikeScene.ts` 有未提交改动，已一并纳入）。
7. **role 页重命名/删除/设为默认使用 `window.prompt`/`confirm`**：与既有页面交互风格一致，H5/App 可用；若小程序端需自绘弹窗，后续可替换为组件（当前未引入新弹窗组件）。
8. **页面 `onShow/onHide` 生命周期与 rAF 循环**：`AvatarPreview` 的 rAF 在 `active` 时启动、`onUnmounted` 停并 `dispose()`；未在真机验证 H5 切页/锁屏后的恢复（后续真机验收）。
9. **未做 git 暂存/提交**（写域禁令）；根 `src/**`、根 `tests/**` 等只读，未触碰并发队友文件。
