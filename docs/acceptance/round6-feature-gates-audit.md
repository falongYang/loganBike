# Round 6 · feature-gates 静态功能探针复核报告

> 复核对象：`tools/acceptance/feature-gates.mjs`（81 条：现状 37 + F-NEW 12 + 视角 AC 23 + 角色 P0 9）
> 复核时间：2027-01-01（Asia/Shanghai）；复跑命令：`node tools/acceptance/feature-gates.mjs`
> 复跑输出：`docs/acceptance/feature-gates.json` / `docs/acceptance/feature-gates.md`（最终复跑 2027-01-01T07:44:02+08:00）
> 只读依据：`apps/uniapp/src/pages/{workshop,paint,fitting,hud,role}/*.vue`、`apps/uniapp/src/App.vue`、`apps/uniapp/src/lib/*`、`apps/uniapp/src/pages.json`、`docs/spec/*`
> 写域：本报告与 `tools/acceptance/feature-gates.mjs`；其它文件未修改。

## 一、结论与统计

| 统计 | 复核前 | 复核后 | 变化 |
| --- | --- | --- | --- |
| present | 25 | 28 | +3 |
| partial | 22 | 19 | -3 |
| missing | 34 | 34 | 0 |
| 合计 | 81 | 81 | 0 |

分类对比（present / partial / missing）：

| 类别 | 复核前 | 复核后 |
| --- | --- | --- |
| F-APP（4） | 3 / 0 / 1 | 3 / 0 / 1 |
| F-WORKSHOP（10） | 5 / 4 / 1 | 5 / 4 / 1 |
| F-PAINT（8） | 2 / 3 / 3 | 1 / 4 / 3 |
| F-FITTING（6） | 5 / 1 / 0 | 6 / 0 / 0 |
| F-HUD（6） | 3 / 3 / 0 | 6 / 0 / 0 |
| F-DATA（3） | 2 / 1 / 0 | 2 / 1 / 0 |
| F-NEW（12） | 2 / 3 / 7 | 2 / 3 / 7 |
| 视角 AC（23） | 2 / 6 / 15 | 2 / 6 / 15 |
| 角色 P0（9） | 1 / 1 / 7 | 1 / 1 / 7 |

- **探针假阴性修正 4 条**：F-FITTING-001、F-HUD-001、F-HUD-004、F-HUD-006（partial → present）。
- **并行实现落盘的 2 条**：F-NEW-001、F-NEW-002（复核期间另一代理已写入 `features/` + `components/` 并在 `fitting.vue`/`workshop.vue` 接线，missing → present；探针同步收紧到真实 testid/组件名）。
- **假阳性纠正 3 条**：F-PAINT-006（present → partial）、F-NEW-003、F-NEW-012（present → missing）。
- **探针/备注修订但不改状态**：F-WORKSHOP-002、006~010、F-PAINT-008、F-FITTING-002/003/006、F-HUD-002/003、F-DATA-001/002/003、AC-3.1/3.2/3.3/AC-S.6（合计 19 条说明/正则更新；其中 F-WORKSHOP-010、F-FITTING-003 收紧了正则，F-FITTING-002 保留既有宽松 `@click`）。
- **真实缺口 53 条**：partial 19 + missing 34（明细见 §五）。
- **状态变更共 9 条**：4 条假阴性修正 + 2 条并行实现落盘 + 3 条假阳性纠正（见 §二）。
- **遗留不确定**：最终复跑时 F-NEW-001/002 已由另一代理落盘并接线（`fitting.vue:12-17`、`workshop.vue:31-35`），本报告已按实际命名重跑；若其后续继续改写命名/结构，需要以最终代码再复跑一次。其余条目无待复跑项。

口径说明：present 代表「模板中存在真实 UI 元素且 handler 已接线到 appStore/bikeScene/本地持久化/组件内实现逻辑」，或该条本就是展示型/负向断言且模板真实绑定/满足；仅注释、文案、类型定义、场景层独占 API 不算 present。partial/missing 不代表运行行为验收失败，但本报告不把无 UI 入口的场景 API 计为 present。

## 二、状态变更明细（9 条）

| ID | 旧 → 新 | 页面证据（文件:行号） | 修改的正则 / 说明 |
| --- | --- | --- | --- |
| F-FITTING-001 天气场景 | partial → present | `apps/uniapp/src/pages/fitting/fitting.vue:29`（`:data-testid="`fitting-weather-${w}`"`）、`:33`（`@click="onWeather(w)"`）、`:295-298`（`onWeather` → `setRideWeather(next)` + `bike?.setRideWeather?.(next)`） | R 改为 `/@click="[^"]*(onWeather\|setRideWeather)\|data-testid="`?fitting-weather-\|data-testid="(weather\|ride-weather)\|weather-option/`；OPT `RIDE_WEATHER_PRESETS` 命中 `bikeScene.ts:1263`。note 由「fitting 页无天气 UI」改为现状描述。 |
| F-HUD-001 开始/结束试骑 | partial → present | `apps/uniapp/src/pages/hud/hud.vue:95-98`（`data-testid="hud-toggle"` + `@click="toggleRide"`）、`:248-257`（`toggleRide` 切换 riding 并 stopRecording）、`:397`/`:410`（`bike.setRideMode(true/false)`） | R 改为 `/@click="[^"]*(toggleRide\|startRide\|stopRide\|endRide\|setRideMode)\|data-testid="(hud-toggle\|ride-(start\|toggle\|end))/`；OPT `setRideMode` 命中 `bikeScene.ts:2111`。note 更新为真实按钮/生命周期接线。 |
| F-HUD-004 环境与侧风 | partial → present | `apps/uniapp/src/pages/hud/hud.vue:66`（`class="card env-card"`）、`:69`/`:73`/`:77`（`hud-weather-text` / `hud-clock` / `hud-wind`）、`:165-170`（`windText` 由 `WEATHER_BASE_WIND[weather] + Math.sin(envT*0.9)*0.6`，下限 0.2） | R 改为 `/data-testid="hud-(weather\|wind\|clock)\|class="[^"]*env-card\|wind-panel\|侧风.*@\|crosswind.*hud/i`；OPT `setRideWeather` 命中 `bikeScene.ts:1263`。note 说明为展示型面板、无独立天气切换按钮。 |
| F-HUD-006 骑行相机 | partial → present | `apps/uniapp/src/pages/hud/hud.vue:111-116`（`data-testid="hud-camera"` + `@click="cycleCamera"`）、`:260-264`（`cycleCamera` → `camIndex = ... % 2` + `bike.setRideCamera?.(camIndex)`）、`:350-352`（C 键同路径） | R 改为 `/@click="[^"]*(cycleCamera\|setRideCamera)\|data-testid="(hud-camera\|ride-camera\|camera-toggle)/`；OPT `setRideCamera` 命中 `bikeScene.ts:2181`。note 更正：场景为 2 态（跟拍/侧拍），与 F-HUD-006 现状一致；AC-S.4 的三模式循环仍缺。 |
| F-PAINT-006 漆料与漆面 | present → partial | `apps/uniapp/src/pages/paint/paint.vue:66`（标题「漆面微调」是旧探针误命中点）、`:68-92`（仅渐变强度/分色角度 `LbSlider` → `setGradient`/`setAngle`）；`apps/uniapp/src/lib/types.ts:7-8`（`PaintMaterial`/`PaintFinish`）；`apps/uniapp/src/lib/bikeScene.ts:1763`（`applyPaint` 消费 `material`/`finish`） | R 收紧为 `/data-testid="paint-(material\|finish)\|material-option\|finish-option\|@click="[^"]*(applyMaterial\|applyFinish\|setMaterial\|setFinish)\|@change="[^"]*(material\|finish)/`（0 命中）；新增 OPT `/export type PaintMaterial\|export type PaintFinish\|function applyPaint\(paintConfig: PaintConfig\)/`（命中 `bikeScene.ts:1763`），故为 partial。note 说明旧 present 由标题文案误命中，页面无 material/finish 选择 UI。 |
| F-NEW-001 Fitting 贴合建议 | missing → present（并行实现落盘） | `apps/uniapp/src/features/fitting.ts:7` `FittingInput`、`:221` `computeFitting`；`apps/uniapp/src/components/FittingPanel.vue:9/24/39/54` 四个输入（fitting-height/inseam/torso/arm）、`:65` `data-testid="fitting-calc"` `@click="computeFit"`、`:98-103` 推荐 `@click="applyFrame(rec)"`；`apps/uniapp/src/pages/fitting/fitting.vue:12-17` `data-testid="fitting-form"` + `<FittingPanel :current-frame-id="state.frameId" />`；`workshop.vue:11-14` `fitting-entry` → `openFitting` | R(UI) 由仅 `/@click="[^"]*(computeFit\|calcFit\|recommend)\|data-testid="fitting-(form\|calc\|result)\|计算贴合/` 扩展为 `/data-testid="fitting-(form\|calc\|result\|height\|inseam\|torso\|arm\|recommendation)\|@click="(computeFit\|applyFrame\(rec\))\|<FittingPanel\b/`（保持 `fileScope: fitting.rel`）；R(model) 原样命中（现首命中 `FittingPanel.vue:154` import，源定义在 `features/fitting.ts:7/221`）。note 更新为现状。 |
| F-NEW-002 组装兼容性检查 | missing → present（并行实现落盘；中间态曾误命中） | `apps/uniapp/src/features/compatibility.ts:9` `CompatibilityIssue`、`:86` `checkCompatibility`、`:191` `saveGate`；`apps/uniapp/src/components/CompatibilityPanel.vue:2` `data-testid="compat-panel"`、`:10` `compat-issue`；`apps/uniapp/src/pages/workshop/workshop.vue:32` `data-testid="compat-save-error"`、`:35` `<CompatibilityPanel :issues="compatibility" />`、`:323-340` `saveGarage` 依据 `saveGate` 阻止 error 保存 | R(UI) 由宽松 `/兼容性\|compatibility.*@\|data-testid="compat/`（中间态被 `features/compatibility.ts:1` 注释误命中）收紧为 `/data-testid="compat-(panel\|issue\|save-error)"\|<CompatibilityPanel\b/` 并加 `fileScope: workshop.rel`；最终命中 `workshop.vue:32`。R(model) 保留。note 记录命名与旧误命中。 |
| F-NEW-003 方案导出 | present → missing | 旧版 `workshop.vue:215` 的命中是 `shareLink()` 里复制分享 URL 的 `navigator.clipboard.writeText`（当前文件 `shareLink` 在 `workshop.vue:281-312`，clipboard 在 `:286-287`），不是导出；全源码无 `exportBuild`/`exportJson`/导出按钮/规格卡 PNG/文本清单导出 | R 移除泛化的 `navigator\.clipboard`，改为 `/exportBuild\|exportJson\|export-build\|export-png\|data-testid="(export\|resume)\|@click="[^"]*export\|规格卡\|watermark/`（0 命中）。note 记录旧误命中来源。 |
| F-NEW-012 HUD 成就与单圈提示 | present → missing | 旧命中 `apps/uniapp/src/pages/fitting/fitting.vue:5` 的 `class="scene-badge"` 是天气场景角标；全源码无 achievement/成就/milestone 实现 | R 移除裸 `badge`，改为 `/achievement\|achievements\|成就\|milestone\|achieve-badge\|data-testid="achiev/`（0 命中）。note 记录旧 `scene-badge` 误命中。 |

## 三、探针/备注修订但不改状态

| ID | 状态（不变） | 修订内容 |
| --- | --- | --- |
| F-WORKSHOP-002 几何对比表 | present | note 由「workshop 页无任何几何参数表（旧 src 有）」改为现状：`workshop.vue:83-109` 有 `geo-table`/`geo-row`，静态绑定 `FRAMES[].geometry`；仅展示，无编辑/对比切换。 |
| F-WORKSHOP-006 部件聚焦 | partial | note 行号 1427 → 现文件约 L1973（`focus(part)`）；UI 仍缺。 |
| F-WORKSHOP-007 查看模式 | partial | note 行号 1412 → 现文件约 L1958（`setViewMode`）；UI 仍缺。 |
| F-WORKSHOP-008 自动旋转 | partial | note 行号 1449 → 现文件约 L1995（`setAutoRotate`）；UI 仍缺。 |
| F-WORKSHOP-009 摄影 PNG | partial | note 行号 1652-1657 → 现文件约 L2248（`snapshot()` 返回 `canvas.toDataURL('image/png')`）；UI 仍缺。 |
| F-WORKSHOP-010 方案保存入口 | present | R 由 `/@click="[^"]*saveBuild\|data-testid="save\|保存方案\|save-slot/`（旧命中「保存方案」空态文案）收紧为 `/data-testid="garage-save"\|@click="[^"]*(saveGarage\|saveBuild)\|data-testid="save-slot/`；命中 `workshop.vue:28`（`garage-save` → `saveGarage` → `appStore.saveBuild()`，脚本 `:323-340`），store `saveBuild` 在 `store.ts:312`。note 由「无任何保存入口按钮」改为现状。 |
| F-PAINT-008 交换主副色/重置涂装 | partial | note 行号 39 → 现按钮 `paint.vue:51-61`（`data-testid="paint-reset"`、`@click="resetPaint"`）及 `:145-148`；`swapPrimarySecondary` 仅 store 存在（`store.ts:301`），UI 仍缺。 |
| F-FITTING-002 试装模式与分类 | present | note 由「fitting.vue 为占位页」改为现状：`:51` `fit-mode-${m}` → `onFitMode`（`:300-304`）、`:72` `fit-category-${c}` → `onCategory`（`:306-308`）、`:103` `onPick`（`:310-326` 调 `appStore.setFrame/setWheel/setGroupSet`）。按指示保留既有宽松 `@click` 匹配。 |
| F-FITTING-003 配件卡带 | present | R 由 `/accessory\|配件卡\|PART_CATALOG\|accesory/i`（会被标题文案命中）收紧为 `/data-testid="fitting-carousel"\|data-testid="`?fit-item-\|@click="onPick\(item\)/`；命中 `fitting.vue:91`，卡片绑定见 `:98-106`，数据 `carouselItems` `:234-265`。 |
| F-FITTING-006 当前配置与侧风 | present | note 由「fitting 页只有占位文案」改为现状：`fitting.vue:146-155`（`data-testid="fitting-config"`、`config-*`）绑定 `configLines` `:270-280`（含侧风稳定性，取安装方式对应轮组）与 `fitting-label` `:282-288`。 |
| F-HUD-002 键盘控制与遥测 | present | note 由「页面未接键盘」改为现状：`hud.vue:335-388` 处理 keydown/keyup（ArrowUp/ArrowDown/Space/KeyC/Escape）并经 `:232` `bike.rideTick(dt, keys)` 更新 telemetry。 |
| F-HUD-003 HUD 数据卡 | present | note 由「hud.vue 为占位页、DOM 无绑定」改为现状：`hud.vue:28-63` 遥测卡（`hud-telemetry`/`hud-speed`/`hud-cadence`/`hud-hr`/`hud-power`、表盘/能量条）绑定 `telemetry`（`:140-155`，类型 `RideTelemetry`）。 |
| F-DATA-001 本地车库 | present | note 由「没有任何车库 UI 入口」改为现状：`workshop.vue:28` `garage-save` → `saveGarage`（`:323-340` → `appStore.saveBuild()`）；`:179` `garage-load` → `loadGarage`（`:342-350` → `loadBuild`）；`:180` `garage-delete` → `deleteGarage`（`:352-360` → `deleteBuild`）；列表 `:164-181`；`store.ts:23` `STORAGE_KEY`、`:250` `localStorage.setItem`。 |
| F-DATA-002 分享链接 | present | note 由「share.ts 未被任何页面 import」改为现状：`workshop.vue:27` `share-link` → `shareLink`（`:281-312` 调 `encodeBuildState` 并复制 `#b=` 链接）；`App.vue:7-24` `onLaunch` 调 `decodeBuildState` 还原并 toast。 |
| F-DATA-003 方案命名 | partial | note 更正：车库列表已存在（`workshop.vue:164-181`），但无命名输入框/`@input`，`saveGarage` 调 `saveBuild()` 不带 name；`saveBuild(name?)` 在 `store.ts:312`。 |
| AC-3.1 跟拍阻尼 | present | note 行号 1627 → 现文件 `bikeScene.ts:2225`（`const follow = reducedMotion ? 1 : 1 - Math.exp(-step * 4)`，`:2226` lerp）；“1.5s 稳定/无回弹”仍需动态实测。 |
| AC-3.2 FOV 过渡 | missing | note 行号 640 → 现文件 `bikeScene.ts:1005`（构造时 `PerspectiveCamera(40, ...)`）；无 `.fov` 动态赋值。 |
| AC-3.3 镜头侧向偏摆 | partial | note 行号 1619-1620 → 现文件 `bikeScene.ts:2215-2216`（仅 `bike.rotation.x` 随 sway；相机 lerp 固定机位）。 |
| AC-S.6 reducedMotion | partial | note 行号 1627 → 现文件 `bikeScene.ts:2225`；三模式相机切换仍不存在。 |

## 四、逐条审计（81 条）

> 状态为本次复跑后的结果；证据行号为复跑脚本输出的首个命中行或页面实际入口行。

### F-APP（4）

| ID | 名称 | 状态 | 判定依据 / 证据 |
| --- | --- | --- | --- |
| F-APP-001 | 视图导航 | present | `pages.json:33` tabBar 配置，`:4` workshop 路由、`:8` paint 路由；`workshop.vue:2` / `paint.vue:2` 页面标记。真实导航存在。 |
| F-APP-002 | 摘要计算与展示 | present | `store.ts:103` `computeSummary`；`workshop.vue:41` 重量 `summary.weight.toFixed(2)`、`:45` 价格 `toLocaleString`、`:49-57` 五维条。真实展示。 |
| F-APP-003 | 指标悬浮明细 | missing | 无 tooltip/popover/点击明细入口；五维条仅静态 `attr-row`。 |
| F-APP-004 | Toast 反馈 | present | `App.vue:14` `uni.showToast`；`components/LbToast.vue:3-11` + `components/toast.ts:19` `showToast`，各页已调用。 |

### F-WORKSHOP（10）

| ID | 名称 | 状态 | 判定依据 / 证据 |
| --- | --- | --- | --- |
| F-WORKSHOP-001 | 车架选择 | present | `workshop.vue:67` `frame-option`、`:72` `@click="appStore.setFrame(frame.id)"`；`store.ts:277` `setFrame`。 |
| F-WORKSHOP-002 | 几何对比表 | present | `workshop.vue:86-109` `geo-table`/`geo-row`，绑定 `FRAMES[].geometry` 的 stack/reach/headAngle/seatAngle/wheelbase。 |
| F-WORKSHOP-003 | 套件选择 | present | `workshop.vue:146` `groupset-option`、`:150` `setGroupSet`；`store.ts:289`。 |
| F-WORKSHOP-004 | 前后轮独立选择 | present | `workshop.vue:122` `wheel-option-${axle}`、`:126` `appStore.setWheel(axle, wheel.id)`；`store.ts:282` `setWheel`。 |
| F-WORKSHOP-005 | 齿比实验室 | missing | 无齿比 UI/计算函数（全源码无 `gear-lab`/`computeGear`/`ratioOf`/`GearRatio`）；`bikeScene.ts` 仅有 `gearGeometry` 3D 网格（约 L419）。 |
| F-WORKSHOP-006 | 部件聚焦 | partial | 场景 `bikeScene.ts:1973` `focus(part)` 存在；`workshop.vue` 无聚焦按钮/入口。 |
| F-WORKSHOP-007 | 查看模式 | partial | 场景 `bikeScene.ts:1958` `setViewMode` 存在；`workshop.vue` 无整车/分解切换 UI。 |
| F-WORKSHOP-008 | 自动旋转 | partial | 场景 `bikeScene.ts:1995` `setAutoRotate` 存在；`workshop.vue` 无自动旋转 UI。 |
| F-WORKSHOP-009 | 摄影 PNG | partial | 场景 `bikeScene.ts:2248` `snapshot()` 返回 `canvas.toDataURL('image/png')`；`workshop.vue` 无快照按钮。 |
| F-WORKSHOP-010 | 方案保存入口 | present | `workshop.vue:28` `data-testid="garage-save"` `@click="saveGarage"`，脚本 `:323-340` 调 `appStore.saveBuild()`；`store.ts:312` `saveBuild(name?)`。 |

### F-PAINT（8）

| ID | 名称 | 状态 | 判定依据 / 证据 |
| --- | --- | --- | --- |
| F-PAINT-001 | 三页签 | missing | `paint.vue` 为单页滚动（主色/涂装预设/漆面微调），无三页签/tab 交互。 |
| F-PAINT-002 | 涂装预设 | present | `paint.vue:41` `data-testid="paint-preset"`、`:45` `@click="applyPreset(preset)"`，`:140-143` 调 `appStore.setPaint`；`catalog.ts:397` `PAINT_PRESETS`。 |
| F-PAINT-003 | 配色分区 | missing | 仅 `primary` 色卡（`:24` `applyPrimary` → `setPaint({ activeZone: 'primary', primary })`）；secondary/accent/logo 无选择入口。 |
| F-PAINT-004 | 色值编辑 | missing | 无 HEX/色值输入框；`paint.vue` 仅渐变强度/分色角度滑块（`:72-91`），无 `<input>`。 |
| F-PAINT-005 | 分拼设计 | partial | `types.ts:9` 有 `SplitMode` 类型；`paint.vue` 无分拼 UI。 |
| F-PAINT-006 | 漆料与漆面 | partial | 页面无 material/finish 选择 UI（仅有渐变/角度滑块）；`types.ts:7-8` 类型与 `bikeScene.ts:1763` `applyPaint` 支持 material/finish → OPT 命中。旧 present 为「漆面微调」文案误判。 |
| F-PAINT-007 | LOGO 独立着色 | partial | `types.ts:6` `PaintZone` 含 `'logo'`；`paint.vue` 无 LOGO 独立着色入口。 |
| F-PAINT-008 | 交换主副色/重置 | partial | `paint.vue:53` `data-testid="paint-reset"` `@click="resetPaint"`（`:145-148`）存在；`swapPrimarySecondary`（`store.ts:301`）无 UI 按钮。 |

### F-FITTING（6）

| ID | 名称 | 状态 | 判定依据 / 证据 |
| --- | --- | --- | --- |
| F-FITTING-001 | 天气场景 | present | `fitting.vue:29` `fitting-weather-${w}`、`:33` `onWeather(w)`，`:295-298` 调 `setRideWeather` + `bike.setRideWeather?.(next)`；`bikeScene.ts:1263` 天气预设/逻辑。 |
| F-FITTING-002 | 试装模式与分类 | present | `fitting.vue:51` `fit-mode-${m}` → `onFitMode`（`:300-304`）、`:72` `fit-category-${c}` → `onCategory`（`:306-308`）；`onPick` `:310-326` 写 `appStore.setFrame/setWheel/setGroupSet`。note 更新为非占位。 |
| F-FITTING-003 | 配件卡带 | present | `fitting.vue:91` `fitting-carousel`、`:98` `fit-item-${fitCategory}`、`:103` `@click="onPick(item)"`；数据 `carouselItems` `:234-265`。 |
| F-FITTING-004 | 试装差值对比 | present | `fitting.vue:126` `data-testid="fitting-delta"`，`:209-223` `deltas` computed（重量/价格/五维差值），`:130-142` 绑定。 |
| F-FITTING-005 | 确认/取消/Esc | present | `fitting.vue:159-160` `fitting-confirm`/`fitting-cancel`，`:340-355` `confirmFitting`/`cancelFitting` 恢复/固化 baseline；`:357-359` `Escape` + `:378` 监听。 |
| F-FITTING-006 | 当前配置与侧风 | present | `fitting.vue:146-155` `fitting-config`/`config-*`，`:270-280` `configLines`（含侧风稳定性，按安装方式取轮组），`:282-288` `fittingLabel`。 |

### F-HUD（6）

| ID | 名称 | 状态 | 判定依据 / 证据 |
| --- | --- | --- | --- |
| F-HUD-001 | 开始/结束试骑 | present | `hud.vue:95-98` `hud-toggle` `@click="toggleRide"`；`:248-257` 切换 `riding`/停录制；`:397`/`:410` `setRideMode(true/false)`；`bikeScene.ts:2111`。 |
| F-HUD-002 | 键盘控制与遥测 | present | `hud.vue:335-388` keydown/keyup（ArrowUp/ArrowDown/Space/KeyC/Escape），`:377-379` 绑定；`:232` `bike.rideTick(dt, keys)`；`bikeScene.ts:2192` 返回 `RideTelemetry`。 |
| F-HUD-003 | HUD 数据卡 | present | `hud.vue:28` `hud-telemetry`、`:30` `hud-speed`、`:34` `hud-cadence`、`:38` `hud-hr`、`:42` `hud-power`，绑定 `telemetry`（`:140-155`）；`types.ts:130` `RideTelemetry`。 |
| F-HUD-004 | 环境与侧风 | present | `hud.vue:66-79` `env-card` + `hud-weather-text`/`hud-clock`/`hud-wind`；`:165-179` `windText`/`clockText` 由 `WEATHER_BASE_WIND` + 时间计算；无独立天气切换按钮（沿用 `rideWeather`）。 |
| F-HUD-005 | 骑行录制 | present | `hud.vue:104` `hud-record`、`:105` `toggleRecord`；`:275-332` `MediaRecorder` 录制/停止/下载 WebM。 |
| F-HUD-006 | 骑行相机 | present | `hud.vue:111-116` `hud-camera` `@click="cycleCamera"`；`:260-264` 调 `bike.setRideCamera?.(camIndex)`，`:350-352` C 键；`bikeScene.ts:2181` 2 态 `setRideCamera`。 |

### F-DATA（3）

| ID | 名称 | 状态 | 判定依据 / 证据 |
| --- | --- | --- | --- |
| F-DATA-001 | 本地车库 | present | `store.ts:312/325/332` `saveBuild`/`loadBuild`/`deleteBuild`，`:23` `STORAGE_KEY`、`:250` `localStorage.setItem`；`workshop.vue:28/179/180` 车库保存/载入/删除按钮及脚本 `:323-360` 调 appStore。 |
| F-DATA-002 | 分享链接 | present | `share.ts:12` `encodeBuildState`；`workshop.vue:27` `share-link` → `shareLink`（`:281-312` 调 `encodeBuildState` 并复制）；`App.vue:7-24` `onLaunch` 调 `decodeBuildState` 还原。 |
| F-DATA-003 | 方案命名 | partial | `store.ts:312` `saveBuild(name?)` 支持 name；`workshop.vue` 无命名输入框（无 `data-testid="build-name"`/`@input`），保存只用默认名。 |

### F-NEW（12）

| ID | 名称 | 状态 | 判定依据 / 证据 |
| --- | --- | --- | --- |
| F-NEW-001 | Fitting 贴合建议 | present | `features/fitting.ts:7/221` `FittingInput`/`computeFitting`；`components/FittingPanel.vue:9/24/39/54` 输入、`:65` `fitting-calc` `@click="computeFit"`、`:98-103` 推荐 `@click="applyFrame(rec)"`；`fitting.vue:12-17` `fitting-form` 渲染 `<FittingPanel>`；`workshop.vue:11-14` `fitting-entry` → `openFitting`。 |
| F-NEW-002 | 组装兼容性检查 | present | `features/compatibility.ts:9/86/191` `CompatibilityIssue`/`checkCompatibility`/`saveGate`；`components/CompatibilityPanel.vue:2/10` `compat-panel`/`compat-issue`；`workshop.vue:32` `compat-save-error`、`:35` `<CompatibilityPanel :issues="compatibility" />`、`:325-333` 保存门禁。 |
| F-NEW-003 | 方案导出 | missing | 无 JSON/规格卡 PNG/文本清单导出函数与 UI；旧 present 被旧版 `workshop.vue:215` 分享复制 `navigator.clipboard` 误命中（现 `:286-287`），已收紧。 |
| F-NEW-004 | 试骑数据对比 | missing | 无 `RideResult`/成绩留存/对比面板（HUD 仅实时 `RideTelemetry`，无结束写入与历史列表）。 |
| F-NEW-005 | 角色系统（契合度评分） | missing | 无 `RoleId`/`roleScore`/权重表/契合度展示；`role.vue:1-41` 为占位页，仅说明文案。 |
| F-NEW-006 | 天气物理联动 | partial | `catalog.ts:90` 有 `crosswind` 字段；无刹车距离/抓地/侧风偏移物理联动（R 0 命中）。 |
| F-NEW-007 | 真实飞轮级差 | missing | 无 `cogs: number[]` 字段/数据（`GroupSet` 仍为字符串 cassette）。 |
| F-NEW-008 | 撤销/重做 | missing | 无 undo/redo 历史栈或快捷键处理。 |
| F-NEW-009 | 分享链接粘贴导入 | partial | 无粘贴导入 UI/输入框；`App.vue:4` 有 `decodeBuildState` 可复用（OPT 命中）。 |
| F-NEW-010 | 车库管理增强 | missing | 无重命名/排序/筛选/删除确认（`workshop.vue` 仅载入/直接删除）。 |
| F-NEW-011 | 车把/码表/码表架分类 | partial | 无 `handlebarId`/`computerId`/`mountId`/三类模型；仅 `bikeScene.ts:1212` 附近有现有 cockpit 3D 分组（OPT）。`fitting.vue:82/192` 的三类为 disabled 占位。 |
| F-NEW-012 | HUD 成就与单圈提示 | missing | 无成就条件/一次性提示实现；旧 present 被 `fitting.vue:5` `scene-badge` 类名误命中，已收紧。 |

### 视角与人物管理 AC（23）

| ID | 名称 | 状态 | 判定依据 / 证据 |
| --- | --- | --- | --- |
| AC-3.1 | 跟拍阻尼 | present | `bikeScene.ts:2225` `const follow = reducedMotion ? 1 : 1 - Math.exp(-step * 4)`，`:2226-2227` `lerp` 相机/目标；动态“1.5s 稳定/无过冲”仍需实测。 |
| AC-3.2 | FOV 随速度过渡 | missing | `bikeScene.ts:1005` 构造时固定 `PerspectiveCamera(40, ...)`；全源码无 `camera.fov` 动态赋值/插值。 |
| AC-3.3 | 摇车镜头侧向偏摆 | partial | 仅 `bikeScene.ts:2215-2216` 车体 `bike.rotation.x` 随 sway；相机 lerp 到固定机位，无侧向偏摆（OPT `swayAmp` 命中）。 |
| AC-3.4 | 超车镜头 | missing | 无 overtake/超车镜头逻辑。 |
| AC-1.1 | 第一人称可见把横/缠带/前轮 | missing | 无 `firstPerson` 模式；HUD 相机仅 2 态（跟拍/侧拍），无第一人称视点。 |
| AC-1.2 | 第一人称视点与 stemEnd | partial | 无 `firstPerson`；OPT `stemEnd` 锚点在场景层存在。 |
| AC-1.3 | 坡度俯仰 | missing | 无 `firstPerson` / `ridePitch`/俯仰逻辑。 |
| AC-1.4 | 第一人称骑手网格可见性 | missing | 无 `firstPerson` / `riderGroup`/头部网格（当前场景无骑手模型）。 |
| AC-1.5 | 第一人称 HUD 联动 | missing | 无 `firstPerson` / HUD 视角联动。 |
| AC-S.1 | 模式切换 0.8s smoothstep | partial | `bikeScene.ts:130` 有 `smoothstep`，`bikeScene.ts:1823-1838` `tweenCamera` 0.65s；无 0.8s 相机模式切换。 |
| AC-S.2 | FOV 与位置共用 t | missing | 无 `camera.fov` 写入/过渡。 |
| AC-S.3 | 切换遥测连续 | missing | 无 `switchCamera`/视角切换遥测保持逻辑。 |
| AC-S.4 | C 键/HUD 按钮三模式循环 | partial | `hud.vue:260-264` 与 `:350-352` 均调 2 态 `cycleCamera`/`setRideCamera`；无 `firstPerson` 三模式循环（OPT `setRideCamera`）。 |
| AC-S.5 | 双视角 PNG / 录制 WebM | present | `hud.vue:275-332` MediaRecorder 录制 WebM；`bikeScene.ts:2248` `snapshot()` 返回 PNG dataURL（OPT）。注：无独立摄影按钮，present 为静态初筛。 |
| AC-S.6 | reducedMotion 视角硬切 | partial | `bikeScene.ts:2225` 跟拍 lerp 有 `reducedMotion ? 1` 硬切；三模式相机切换不存在（OPT 命中）。 |
| AC-V.1 | 四个 rider 预设机位 | partial | `bikeScene.ts:1823` `tweenCamera`（0.65s，`onControlStart` `:1928` 可打断）；无四个 rider 预设机位（`setViewMode` 的三个整车/细节/分解视角不是 rider 预设）。 |
| AC-V.2 | 人物编辑预览位 | missing | 无人物编辑面板/预览位；`role.vue` 占位。 |
| AC-R.1 | 骑手腿部 IK | missing | 无 `riderGroup`/腿部 IK（当前无骑手模型）。 |
| AC-R.2 | 骑手摇车姿态 | missing | 无骑手模型/摇车臀部离鞍逻辑。 |
| AC-R.3 | 骑手材质天气矩阵 | missing | 无骑手材质矩阵。 |
| AC-R.4 | RiderProfile CRUD | missing | 无 `RiderProfile`/`logan-cycling-riders-v1`/`setDefaultRider` 等。 |
| AC-R.5 | 身高→眼高映射 | missing | 无 `heightCm`/`eyeHeight`/`riderEye`。 |
| AC-R.6 | 爆炸视图隐藏骑手 | missing | 无 `riderGroup.visible` 逻辑。 |

### 角色形象系统 P0（9）

| ID | 名称 | 状态 | 判定依据 / 证据 |
| --- | --- | --- | --- |
| P0-1 | AvatarConfig + clamp | missing | 无 `AvatarConfig`/`clampAvatar` 类型与校验；`role.vue:1-41` 占位。 |
| P0-2 | 程序化人体渲染器 | missing | 无 `AvatarRenderer`/`buildAvatar`/`riderGroup`。 |
| P0-3 | 捏捏编辑器 UI | missing | role 页仅说明文案，无滑块/预设/随机生成控件。 |
| P0-4 | 3 个默认预设（logan-club） | missing | 无 `logan-club` 预设数据。 |
| P0-5 | AvatarStore CRUD | missing | 无 `AvatarStore`/`logan-cycling-avatars-v1`。 |
| P0-6 | HUD 静态骑行姿态 | missing | 无 `riderGroup`/`ridingPose` 骑手静态姿态。 |
| P0-7 | jersey 与涂装联动 | missing | 无 `usePaintLink`/jersey-paint 联动。 |
| P0-8 | 分享链接双段 #b=&a= | partial | `share.ts:12` encodeBuildState 与 `App.vue:4` decodeBuildState 仅 `#b=`；无 `#a=`/`encodeAvatar`/`avatarToken` 形象段（OPT 命中旧 #b= 编解码）。 |
| P0-9 | 照片上传入口不开放 | present | 负向断言：全源码无 `photo-upload`/`avatar-upload`/`uploadPhoto`/`type="file"` 等入口；`role.vue` 无上传控件，0 命中符合要求。 |

## 五、仍为 partial / missing 的真实缺口清单

### partial（19 条）

| ID | 名称 | 现状缺口 |
| --- | --- | --- |
| F-WORKSHOP-006 | 部件聚焦 | 场景 `focus(part)` 有，workshop 无聚焦 UI 入口。 |
| F-WORKSHOP-007 | 查看模式（整车/分解） | 场景 `setViewMode` 有，workshop 无切换按钮。 |
| F-WORKSHOP-008 | 自动旋转 | 场景 `setAutoRotate` 有，workshop 无 UI。 |
| F-WORKSHOP-009 | 摄影 PNG | 场景 `snapshot()` 有，workshop 无快照按钮。 |
| F-PAINT-005 | 分拼设计 | 仅 `SplitMode` 类型，无分拼 UI。 |
| F-PAINT-006 | 漆料与漆面 | 类型/场景 `applyPaint` 支持 material/finish，页面无选择 UI。 |
| F-PAINT-007 | LOGO 独立着色 | 类型 `PaintZone` 含 logo，页面无独立着色入口。 |
| F-PAINT-008 | 交换主副色/重置 | 重置按钮存在；`swapPrimarySecondary` 无 UI。 |
| F-DATA-003 | 方案命名 | `saveBuild(name?)` 支持命名，无命名输入框。 |
| F-NEW-006 | 天气物理联动 | 仅 catalog `crosswind` 字段；无刹车/抓地/侧风物理联动。 |
| F-NEW-009 | 分享链接粘贴导入 | 有 `decodeBuildState`，无粘贴导入 UI。 |
| F-NEW-011 | 车把/码表/码表架分类 | 仅现有 cockpit 3D 分组；无三类数据模型与开放 UI。 |
| AC-3.3 | 摇车镜头侧向偏摆 | 仅车体摆动；相机无侧向偏摆。 |
| AC-1.2 | 第一人称视点/stemEnd | 有 stemEnd 锚点，无 firstPerson 视点。 |
| AC-S.1 | 0.8s 模式切换 | 有 smoothstep/tweenCamera 0.65s，无 0.8s 相机模式切换。 |
| AC-S.4 | 三模式循环 | 仅 2 态相机；无 firstPerson 三模式循环。 |
| AC-S.6 | reducedMotion 硬切 | 仅跟拍 lerp 有硬切；三模式切换不存在。 |
| AC-V.1 | 四个 rider 预设机位 | 有 `tweenCamera`，无 rider 四预设机位。 |
| P0-8 | 分享链接 #a= 形象段 | 有 `#b=` 旧编解码；无 `#a=` 形象段编码。 |

### missing（34 条）

| ID | 名称 | 现状缺口 |
| --- | --- | --- |
| F-APP-003 | 指标悬浮明细 | 无 tooltip/popover/点击明细入口。 |
| F-WORKSHOP-005 | 齿比实验室 | 无齿比 UI/计算函数（仅 3D `gearGeometry`）。 |
| F-PAINT-001 | 三页签 | paint 为单页滚动，无三页签。 |
| F-PAINT-003 | 配色分区 | 仅 primary 色卡；secondary/accent/logo 无入口。 |
| F-PAINT-004 | 色值编辑 | 无 HEX/色值输入。 |
| F-NEW-003 | 方案导出 | 无 JSON/规格卡 PNG/文本清单导出（旧 present 为 clipboard 误命中）。 |
| F-NEW-004 | 试骑数据对比 | 无 `RideResult`/成绩留存/对比面板。 |
| F-NEW-005 | 角色契合度评分 | 无 RoleId/评分/权重；role 页占位。 |
| F-NEW-007 | 真实飞轮级差 | 无 `cogs: number[]`。 |
| F-NEW-008 | 撤销/重做 | 无历史栈/快捷键。 |
| F-NEW-010 | 车库管理增强 | 无重命名/排序/筛选/删除确认。 |
| F-NEW-012 | HUD 成就/单圈提示 | 无成就逻辑（旧 present 为 `scene-badge` 误命中）。 |
| AC-3.2 | FOV 随速度过渡 | FOV 固定 40°，无 40→52 过渡。 |
| AC-3.4 | 超车镜头 | 无 overtake 镜头逻辑。 |
| AC-1.1 | 第一人称可见把横/前轮 | 无 firstPerson 模式。 |
| AC-1.3 | 坡度俯仰 | 无 firstPerson / ridePitch。 |
| AC-1.4 | 第一人称骑手头部可见性 | 无 firstPerson / riderGroup 头部网格。 |
| AC-1.5 | 第一人称 HUD 联动 | 无 firstPerson / HUD 视角联动。 |
| AC-S.2 | FOV 与位置共用 t | 无 `camera.fov` 写入/过渡。 |
| AC-S.3 | 切换前后遥测连续 | 无 switchCamera/遥测保持。 |
| AC-V.2 | 人物编辑预览位 | 无人物编辑面板/预览位。 |
| AC-R.1 | 骑手腿部 IK | 无 riderGroup/腿部 IK。 |
| AC-R.2 | 骑手摇车姿态 | 无骑手模型/摇车姿态。 |
| AC-R.3 | 骑手材质天气矩阵 | 无骑手材质矩阵。 |
| AC-R.4 | RiderProfile CRUD | 无 RiderProfile 存储/CRUD。 |
| AC-R.5 | 身高→眼高映射 | 无 heightCm/eyeHeight。 |
| AC-R.6 | 爆炸视图隐藏骑手 | 无 riderGroup.visible 逻辑。 |
| P0-1 | AvatarConfig/clamp | 无 AvatarConfig 类型与 clamp 校验。 |
| P0-2 | 程序化人体渲染器 | 无 AvatarRenderer/buildAvatar/riderGroup。 |
| P0-3 | 捏捏编辑器 UI | role 页占位，无编辑器控件。 |
| P0-4 | 3 个默认预设/logan-club | 无预设数据。 |
| P0-5 | AvatarStore CRUD | 无存储/键。 |
| P0-6 | HUD 静态骑行姿态 | 无 riderGroup/ridingPose。 |
| P0-7 | jersey 与涂装联动 | 无 usePaintLink。 |

## 六、复核说明与遗留项

1. **命名不依赖行号**：本次修改的正则匹配真实 handler/testid/API 名（`onWeather`、`toggleRide`、`cycleCamera`、`hud-camera`、`hud-toggle`、`hud-weather-text`/`hud-wind`、`garage-save` + `saveGarage`/`saveBuild`、`fitting-carousel`/`fit-item-` + `onPick`、`fitting-form` + `computeFit`/`applyFrame`、`compat-panel`/`compat-issue`/`compat-save-error` + `CompatibilityPanel`、`export*`/`achievement*`），未使用泛化 `/@click/` 让新条目通过；F-FITTING-002 的既有宽松模式按指示保留。
2. **未删除任何探针、未新增条目、未把 OPT 升级为 R**；F-PAINT-006 仅将原 UI 条件收紧并补一条场景层 OPT 以正确表达「场景/类型有、页面无 UI」的 partial 状态。
3. **并行实现落盘说明**：复核早期 `fitting.vue`/`workshop.vue` 还是旧版（mtime 07:34–07:35）；随后另一代理新增 `apps/uniapp/src/features/{fitting,compatibility}.ts`、`components/{FittingPanel,CompatibilityPanel}.vue` 并更新两页（mtime 07:42）。本次已在落盘后按实际命名修正 F-NEW-001/002 探针并重跑，最终结果以 07:44:02 的复跑为准；若该代理后续继续修改命名或结构，需重新执行 `node tools/acceptance/feature-gates.mjs` 确认。
4. **未触碰范围**：未修改 `apps/**`、`src/**`、`docs/spec/**`、`tests/**` 及其它 tools 脚本；未执行构建/服务/依赖安装/写 git 操作。运行门禁仅重写 `docs/acceptance/feature-gates.{md,json}` 与生成本报告。
