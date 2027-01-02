# Round 7 · HUD 增量功能补齐（F-NEW-004 / F-NEW-006 / F-NEW-012）

- 交付形态：`apps/uniapp`（uni-app3 + Vue3 + TS）
- 写域：`apps/uniapp/src/pages/hud/hud.vue`、`apps/uniapp/src/components/HudRideCompare.vue`、`apps/uniapp/src/features/rideRecords.ts`、`apps/uniapp/tests/rideRecords.test.ts`、`apps/uniapp/tests/hud-regression.test.ts`、本报告。
- 未改动：`apps/uniapp/src/lib/**`、`App.vue`、`pages.json`、其它页面、已有组件（`FittingPanel.vue` / `CompatibilityPanel.vue` / `LbSlider.vue` / `LbToast.vue` / `toast.ts`）、`docs/spec/**`、`tools/**`、根 `tests/**`。
- 未执行：`git`、启停服务、`uni build`、装包（按要求）。

## 1. 验证结果（本地实测，2027-01-01）

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 类型检查 | `cd apps/uniapp && npx tsc --noEmit` | **exit 0**，0 error |
| 单测 | `cd apps/uniapp && ../../node_modules/.bin/vitest run --config tests/vitest.config.ts` | **exit 0**，5 files / **76 tests passed** |
| SFC 语法自检 | `@vue/compiler-sfc` `parse` + `compileScript` + `compileTemplate`（hud.vue、HudRideCompare.vue） | 0 template error（仅编译期检查，非运行时渲染验证） |
| 视觉硬规则 | `tests/hud-regression.test.ts` 内静态扫描 + 人工 grep | 通过（见 §5） |

单测明细：

- `tests/rideRecords.test.ts`：31 passed（新增）
- `tests/hud-regression.test.ts`：18 passed（新增，源码契约 + 样式静态扫描）
- 既有：`tests/compatibility.test.ts` 6、`tests/fitting.test.ts` 4、`tests/workshop-gear.test.ts` 17（均未改动，继续通过）

## 2. 逐条状态

| 功能 | 状态 | 说明 |
| --- | --- | --- |
| F-NEW-004 试骑数据对比 | **done** | 结束试骑生成 `RideResult` 并持久化；成绩列表、2–3 条对比面板（表格+纯 CSS 条形图）、配置不同提示、不足 2 条空态、差异解释全部实现。 |
| F-NEW-012 成就与单圈提示 | **done**（「满程不掉队」数值口径为规格推演，见下） | 3 项一次性成就，达成时顶部 `aria-live` 成就条 + toast，不阻塞骑行；一次试骑内每项只提示一次；结束时写入 `RideResult.achievements` 并持久化。 |
| F-NEW-006 天气物理联动（HUD 侧） | **partial**（HUD 提示已做；物理位移/刹车系数属 lib，未改） | 高侧风（前轮 `crosswind === '高'` 且速度 >40 km/h）→ `hud-wind-alert`；雨夜 → `hud-wet-alert`（刹车距离 ×1.3 与抓地提示）。真实车体横向扰动与制动系数在 `apps/uniapp/src/lib/bikeScene.ts`，不在写域，未改。 |
| F-HUD-001..006 现状 | **done（未回退）** | 见 §3 回归保护。 |
| F-HUD-004 环境卡/天气切换（可选） | **done** | 环境卡持续显示当前天气；新增 晴 / 黄昏 / 雨夜 三个切换按钮，写共享 `rideEnv` 并调 `bike.setRideWeather`。 |

### F-NEW-004 实现位置与口径

- 纯逻辑 `apps/uniapp/src/features/rideRecords.ts`
  - `RIDES_STORAGE_KEY = 'logan-cycling-rides-v1'`（L13，独立 key；测试断言 `logan-cycling-builds-v1` / `logan-cycling-avatars-v1` 不被改动）、`MAX_RIDE_RESULTS = 20`（L15）。
  - `RideResult`（L30-48）：规格 7 个必填字段 `buildName, time, dist, avgSpeed, maxSpeed, energyUsed, savedAt`（逐字一致）；可选扩展 `groupsetId/groupsetName/aero/achievements`（缺省时不写入，保持最小形状）。
  - `makeRideResult`（L167）：`avgSpeed = dist / (time / 3600)`、`energyUsed = 100 − telemetry.energy`、`maxSpeed` 取 HUD 过程逐帧采样最大值、`time/dist` 取 `bike.rideTick()` 返回的 `time/dist`、`buildName` 取 `appStore.getSummary()` 的 `frame.brand + frame.name`（与 fitting 页同口径）。均非硬编码。
  - `addRideResult`（L261）：置顶新成绩、同一 `savedAt` 顺延 1ms 保证 key 唯一、超 20 条淘汰 `savedAt` 最旧；`normalizeRides` 亦按 `savedAt` 降序截断 20。
  - `loadRideResults` / `persistRideResults`（L292 / L305）：无 localStorage、损坏 JSON、非数组、写入抛配额错误均安全降级不抛错；只写独立 key。
  - `compareRides`（L444）：不足 2 条返回 `null`（UI 空态）；最多 3 条；5 项指标给出数值、相对基准（首条）差值 `delta`、归一化 `ratio`、最优列 `bestIndex`（指标全等或并列时不标最优）；`compareConfigs`（L369）同套件可比 / 不同套件提示「配置不同：套件 vmax 不同…」/ 旧成绩缺套件提示「配置信息缺失…」；`explainRideDifference`（L396）按气动评分 `aero` 给出「气动高 → 极速高」等解释，缺 `aero` 时明确说明无法解释、不编造。
- 页面 `apps/uniapp/src/pages/hud/hud.vue`
  - `summary` computed（L222）随 `appStore.subscribe` 更新；`rides` 初始自 `loadRideResults()`。
  - `recordRideResult`（L385）：`time <= 0`（无任何有效骑行帧）直接跳过不生成空成绩；生成 → `addRideResult` → `persistRideResults` → 清理失效选中 → toast「成绩已保存」。
  - `toggleRide`（L428）：`riding` 置 false 分支按「先留成绩 → 清成就 → 停录制 → `bike.setRideMode(false)`」顺序执行。
  - `deactivate`（L595，onHide）：若仍在骑行同样调用 `recordRideResult()`，避免直接离开 HUD 丢成绩；`toggleRide` 已结束的状态不会重复保存。
  - `toggleCompare`（L408）：已选再点取消；最多 3 条，超出 toast「最多选择 3 条成绩进行对比」。
- 组件 `apps/uniapp/src/components/HudRideCompare.vue`
  - 成绩列表（每条：车架名、时间、用时/里程/均速/极速/能耗、套件与气动、已达成成就）+ `＋ 对比 / ✓ 已选` 按钮。
  - 对比面板：表头 2–3 列（系列名 + 序号 + 保存时间）、5 行指标（数值 + 相对基准差值，最优列高亮）、`hud-compare-config-note` 配置提示、纯 CSS 条形图（`width: ratio%`，数值为 0 时 0 宽，正值最小 4% 可见，无任何图表库）、差异说明列表。
  - 空态：无成绩 → `hud-rides-empty`；选中 0 条 / 1 条 / 未满 2 条 → `hud-compare-empty` 引导「至少选择 2 条成绩开始对比」/「还需再选 1 条成绩（最多 3 条）」。

### F-NEW-012 实现位置与口径

- `apps/uniapp/src/features/rideRecords.ts`：`ACHIEVEMENTS`（L78）、`ACHIEVEMENT_THRESHOLDS`（L58）、`evaluateAchievements`（L114）。
  - `max-speed-60` 极速 60+：`speed > 60`（严格大于，60.0 不触发，测试覆盖）。
  - `dist-5km` 单程 5km：`dist >= 5`（km，来自 `rideTick().dist`）。
  - `full-ride-no-drop` 满程不掉队：`time >= 60s && rank > 0 && rank <= 6 && riders >= 12`，其中 `time/rank/riders` 均为 `rideTick()` 返回字段（`bikeScene.ts:2238-2239`：`rank` 1 最优…12 最末，`riders=12`）。规格仅枚举名称「满程不掉队」未给数值阈值 → 口径为「满 60 秒且保持在前 6 名集团（共 12 人）」，阈值集中于 `ACHIEVEMENT_THRESHOLDS` 便于验收后调整。
  - `evaluateAchievements` 只返回「本次新达成」id（已解锁的不再返回），纯函数无副作用。
- `hud.vue`：`unlockedAchievements` / `achievementQueue` / `achievementTimer` / `achievementBanner`；`loop`（L315）每帧更新 `rideMaxSpeed` 并判定；`unlockAchievements`（L341）入队；`showNextAchievement`（L350）队列逐项展示 2200ms + `showToast('成就达成：…', 'success')`；`beginRideTracking`（L375）在每次开始/进入试骑时清空 max、成就与队列 → 下一次试骑可再次触发；`recordRideResult` 把 `achievements` 写入 `RideResult`；`toggleRide` 结束时 `resetAchievementUi`。
- 成就条：`role="status" aria-live="polite"`、固定顶部 `pointer-events: none`、不拦截键鼠/触控；→ 不阻塞骑行。

### F-NEW-006 实现位置与口径（HUD 侧）

- `apps/uniapp/src/features/rideRecords.ts`：`WEATHER_ALERT_RULES`（L495）、`evaluateWeatherAlerts`（L516）。
  - 高侧风：`wheelCrosswind === '高'`（`appStore.getSummary().frontWheel.crosswind`，与 F-FITTING-006 整套取前轮一致）且 **当前速度 > 40 km/h**（严格大于）→ `hud-wind-alert`，标题 `高侧风警示 · x m/s`，详情给出横偏/操控难度说明并注明「物理属 lib/bikeScene，本页仅做 HUD 提示」。
  - 雨夜：`weather === 'rain'`（`dusk` 为黄昏按规格不触发雨夜提示）→ `hud-wet-alert`，标题 `雨夜湿滑 · 刹车距离 ×1.3`，详情「制动距离约为干燥路面的 1.3 倍（×1.3），请提前刹车并加大跟车距离」。
  - **阈值口径说明（重要）**：规格原文为「侧风高（天气基准 + 轮组 crosswind≥高）时高速段加横向扰动」，验收为「高侧风轮组在 v>40 时可见偏移且 HUD 出现提示」。规格**没有**「风速 > 40 km/h」的数值阈值；HUD 显示风速来自 `lib/rideEnv.ts`（m/s，晴 2.1 / 黄昏 1.4 / 雨夜 3.8 基准 ±0.6 摆动），40 km/h ≈ 11.1 m/s 在该遥测口径下不可达，因此 HUD 提示采用规格验收原文的「crosswind=高 且速度>40 km/h」口径；`windMs` 仅用于提示中显示当前风速。
  - 当前默认整车前轮 crosswind 为「中」，默认配置不会出现 `hud-wind-alert`；装配高 crosswind 轮组（如 zipp-404-firecrest / bora-ultra-wto-60 / enve-ses-6-7 / cadex-65）并骑到 >40 km/h 才出现。
- `hud.vue`：`weatherAlerts` computed（L262）→ `windAlert` / `wetAlert`；模板 `hud-wind-alert` / `hud-wet-alert`（`role="alert"`）。
- **未做（lib 写域外）**：车体真实横向位移/操控难度系数、雨夜制动系数 ×1.3 的真实物理减速——均在 `apps/uniapp/src/lib/bikeScene.ts`，按约束未改；HUD 仅提示，文案中已向用户明示。

## 3. F-HUD-001..006 回归保护

`tests/hud-regression.test.ts` 以源码契约断言锁定：

- `bike.setRideMode(true)` / `bike.setRideMode(false)` 保留；`onShow(() => { activate(); })` / `onHide(() => { deactivate(); })` 保留；`hud-toggle` 文案仍为 `▶ 开始试骑` / `■ 结束试骑`。
- 键盘 `ArrowUp / ArrowDown / Space / KeyC / Escape` 分支保留，`bindKeys/unbindKeys` 未改。
- 遥测卡 `hud-telemetry / hud-speed / hud-cadence / hud-hr / hud-power`；环境卡 `hud-weather-text / hud-clock / hud-wind` 全部保留。
- 相机 `跟拍 / 侧拍` 文案与 `bike.setRideCamera` 调用保留（`camIndex` 逻辑未改）。
- 录制按钮 `hud-record`、`MediaRecorder` 采集与 `stopRecording()` 逻辑保留（仍由 `toggleRide` 结束与 `deactivate` 调用）。
- `LbToast` + `showToast` 复用，未新增 toast 系统。
- 行为差异提示（有意）：结束试骑/离开 HUD 现在会先保存成绩，再停录制、切摄影棚；开始/重新进入试骑会清空本次成就与遥测初值。原「toggleRide 须仍 `bike.setRideMode(true/false)`」保持成立。

## 4. 新增/变更 testid 清单

`hud.vue`：

| testid | 元素 |
| --- | --- |
| `hud-achievement` | F-NEW-012 成就条（`role="status"` `aria-live="polite"`，`data-achievement-id` 为成就 id） |
| `hud-weather-switch` | 天气切换容器 |
| `hud-weather-sunny` / `hud-weather-dusk` / `hud-weather-rain` | 晴 / 黄昏 / 雨夜切换按钮（`aria-pressed` 同步） |
| `hud-wind-alert` | F-NEW-006 高侧风提示（`role="alert"`） |
| `hud-wet-alert` | F-NEW-006 雨夜湿滑·刹车距离 ×1.3 提示（`role="alert"`） |

`HudRideCompare.vue`：

| testid | 元素 |
| --- | --- |
| `hud-result-panel` | 成绩对比面板根容器 |
| `hud-rides-count` | 已存 N / 20 |
| `hud-rides-empty` | 无成绩空态 |
| `hud-rides-list` | 成绩列表容器 |
| `hud-ride-item` | 单条成绩（`data-index`、`data-saved-at`、`data-selected`） |
| `hud-ride-select` | 选择对比按钮（`aria-pressed`、`data-saved-at`） |
| `hud-ride-achievements` | 成绩详情中已达成成就行 |
| `hud-ride-compare` | 对比区容器 |
| `hud-compare-empty` | 不足 2 条空态引导 |
| `hud-compare-config-note` | 配置不同 / 配置缺失提示（`role="note"`） |
| `hud-compare-table` | 对比表格 |
| `hud-compare-series-name` | 系列名（`data-index`） |
| `hud-compare-row` | 指标行（`data-metric`：time/dist/avgSpeed/maxSpeed/energyUsed） |
| `hud-compare-value` | 指标数值（`data-metric`、`data-index`） |
| `hud-compare-delta` | 相对基准差值（`data-metric`、`data-index`、`data-delta`） |
| `hud-compare-chart` | 条形图容器 |
| `hud-compare-bar` | 条形（`data-metric`、`data-index`、`data-value`，宽度 `style.width`） |
| `hud-compare-explain` | 差异说明（气动→极速等） |

既有 testid 全部保留：`page-hud`、`hud-stage`、`hud-telemetry`、`hud-speed`、`hud-cadence`、`hud-hr`、`hud-power`、`hud-weather-text`、`hud-clock`、`hud-wind`、`hud-toggle`、`hud-record`、`hud-camera`。`page-hud` 额外带 `data-weather` 属性便于探针判定当前天气。

## 5. 视觉硬规则合规

- `font-size`：新增样式均为 20/22/24/26/28rpx（≥20rpx）；hud.vue 原有 `12px`（L912，既存样式）按 375 基准为 24rpx 等效 ≥10px。
- `border-radius`：新增仅 8/12/16rpx、999rpx、50%，无 14rpx 等越档值。
- `box-shadow`：新增声明全部含 `var(--lb-e1)` / `var(--lb-e3)`，无 ad-hoc 阴影。
- `transition/animation`：仅 120/180/300ms，缓动全部 `var(--lb-ease-out)`；关键帧 `hud-achieve-in` 300ms var(--lb-ease-out)。
- 禁用散点色 `#ee443a / #ff625a / #ff756e / #8fb8e8`：新增文件 0 命中，语义色走 `--lb-*` token。
- 新可点元素（天气按钮 `.hud-act.weather-btn`、对比选择按钮 `.hud-act.ride-select`）均有 `:hover`、`:active`、`:focus-visible`（白 outline 2px + `--lb-glow-focus`）；`.ride-item` 卡片本身不可点。
- 文本对比度：`--lb-text` / `--lb-text-2` 在白/深玻璃上与既有页面一致；警示标题用 `--lb-warning` / `--lb-danger`（深色玻璃上 ≥4.5:1）。
- 复用 `LbToast` / `showToast`，未引入新 toast 或图表库。
- 测试 `tests/hud-regression.test.ts` 对以上规则做了源码级扫描（字体、圆角、阴影、时长缓动、禁色、`:active/:focus-visible`）。

## 6. 遗留与风险

1. **F-NEW-006 物理侧未实现**（lib 写域外）：`bikeScene.ts` 未加入横向扰动位移、操控难度系数与雨夜制动 ×1.3 的真实减速；因此验收项「高侧风轮组在 v>40 时可见偏移」在 3D 场景中**不会**发生，仅 HUD 出现提示（`hud-wind-alert`）。需由 lib owner 决定后续实现。
2. **「满程不掉队」数值口径为推演**：规格只给名称，本实现取 `time ≥ 60s && rank ≤ 6 && riders ≥ 12`；如同一验收口径另有定义，仅需改 `ACHIEVEMENT_THRESHOLDS`（`rideRecords.ts:58-67`）。
3. **极速为逐帧采样**：`RideTelemetry` 无 `maxSpeed` 字段，`maxSpeed` 由 HUD 在 rAF 循环内取 `telemetry.speed` 最大值（约 60fps，一般足够；两帧之间理论峰值可能略低估）。
4. **未做运行时/E2E 目检**：按约束未启服务、未构建、未跑浏览器；本次验证为 `tsc --noEmit` + node 单测 + SFC 编译期检查 + 静态样式扫描。H5 运行时行为（渲染、ref 解包、`@click` 回调、localStorage 读写）需由 lead 门禁在真实页面复核。
5. **toast 单例**：成就提示与「成绩已保存」共用 `LbToast`；若结束试骑时成就条仍在 2.2s 展示期内，保存 toast 会覆盖成就 toast（顶部成就条仍正常展示直到计时结束）。仅在极端时序下出现，不丢数据、不重复提示。
6. 未提供「清除成绩 / 删除单条」入口：规格未要求；如需重置演示可清 `localStorage['logan-cycling-rides-v1']`。
7. `dusk`（黄昏）按规格不触发雨夜湿滑提示；若验收口径将 dusk 视作夜，仅需在 `evaluateWeatherAlerts` 的雨夜判定处扩展（当前按规格原文「雨夜」取 `rain`）。
