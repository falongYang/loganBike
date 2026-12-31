# Round 6 功能补全（F-NEW-001 Fitting / F-NEW-002 组装兼容性）交付说明

- 日期：2027-01-01（Asia/Shanghai）
- 范围：`apps/uniapp`（uni-app 3 + Vue3 + TS），不触碰 `src/lib/**`、`App.vue`、`pages.json`、`docs/spec/**`、`tools/**`、根 `tests/**`；未做任何 git 操作，未安装依赖，未启动/停止服务，未运行 uni build。
- 规格来源：`docs/spec/功能细化清单.md:430-440`（F-NEW-001）、`docs/spec/功能细化清单.md:441-452`（F-NEW-002）。

## 1. 改动文件

### 新建
| 文件 | 说明 |
| --- | --- |
| `apps/uniapp/src/features/fitting.ts` | F-NEW-001 纯逻辑：`FittingInput` / `FittingResult` / `computeFitting` / `validateFittingInput` / `applyFittingRecommendation` / `buildFittingBadge`，注释含可复算公式与推导 |
| `apps/uniapp/src/features/compatibility.ts` | F-NEW-002 纯逻辑：`CompatibilityIssue` / `checkCompatibility` / `saveGate` / `isSaveBlocked` / `garageCompatMark` / `parseCassetteMaxCog` |
| `apps/uniapp/src/components/FittingPanel.vue` | 贴合输入 + 计算 + 推荐列表 + 每款偏差徽标的 UI 组件 |
| `apps/uniapp/src/components/CompatibilityPanel.vue` | 兼容性提示列表组件；空数组不渲染任何节点 |
| `apps/uniapp/tests/vitest.config.ts` | 仅用于 `apps/uniapp` 纯逻辑单测的 vitest 配置（root 指向 `apps/uniapp`，include `tests/**/*.test.ts`） |
| `apps/uniapp/tests/fitting.test.ts` | F-NEW-001 验收单测（4 例） |
| `apps/uniapp/tests/compatibility.test.ts` | F-NEW-002 验收单测（6 例） |

### 修改
| 文件 | 说明 |
| --- | --- |
| `apps/uniapp/src/pages/fitting/fitting.vue` | 侧栏顶部新增 `data-testid="fitting-form"` 区块，渲染 `<FittingPanel :current-frame-id="state.frameId" />`；保留 `baseline = ref<BuildState | null>(null)` 热修与 `captureBaseline/confirmFitting/cancelFitting/baseSummary` 全部 `.value` 写法 |
| `apps/uniapp/src/pages/workshop/workshop.vue` | 顶部新增 `fitting-entry`（点击 `uni.switchTab` 到 fitting 页）；`action-bar` 下方新增 `compat-save-error` 行内错误与 `<CompatibilityPanel :issues="compatibility" />`；`saveGarage` 接入 `saveGate` 拦截 error；车库卡新增 `garage-compat-mark`（「含警示」/「含错误」）；`compatibility` 为 `computed(() => checkCompatibility(state.value))`，随配置自动重算 |

未修改 `src/lib/**`、`App.vue`、`pages.json`、`docs/spec/**`、`tools/**`、根 `tests/**` 或其他页面。

## 2. F-NEW-001 Fitting 贴合建议（P0）

### 2.1 输入与校验（边界）
- 必填：`height`（cm）、`inseam`（cm）；可选：`torso`（躯干 cm）、`arm`（臂长 cm）。
- 合法范围常量 `FITTING_LIMITS`：身高 140–210cm、跨高 60–100cm（含端点合法）。
- 非法输入：
  - `height < 140` 或 `> 210` → 字段标红，文案「身高需在 140–210cm 之间」；
  - `inseam < 60` 或 `> 100` → 字段标红，文案「跨高需在 60–100cm 之间」；
  - 非数值/空 → 「请输入身高（cm）」「请输入跨高（cm）」；跨高 ≥ 身高 → 「跨高需小于身高」；
  - 可选字段若填写：躯干/臂长须 > 0 且 < 身高，否则字段标红并拦截。
  - 任一错误时 `computeFitting` 返回 `{ ok:false, errors, notes:[], targets:null, results:[], recommendations:[] }`，不计算、不产生任何推荐；结果区（`fitting-result`）不渲染。
- 可选字段缺失：按默认比例估算并在页面 `fitting-notes` 注明，例如「躯干长度未填写：按身高 178cm × 0.3 = 53.4cm 估算」「臂长未填写：按身高 178cm × 0.35 = 62.3cm 估算」。

### 2.2 计算公式（与 `src/features/fitting.ts` 注释一致，可复算）
- 躯干 `torso = 输入值 ?? height × 0.30`；臂长 `arm = 输入值 ?? height × 0.35`。
- 姿态系数 `postureFactor = clamp(1.02 − (torso / height − 0.30) × 2, 0.96, 1.08)`，保留 4 位小数（躯干占比越大越偏气动，stack 越低；基准占比 0.30 → 1.02）。
- 目标 `stack = round1(inseam × 10 × 0.665 × postureFactor)`（`inseam`cm→mm，经验公式 stack ≈ inseam×0.665×姿态系数）。
- 目标 `reach = round1(torso × 7.4 + (arm − height × 0.35) × 2)`（躯干每 cm 约 7.4mm reach；臂长按相对默认比例 ±1cm 修正 ±2mm）。
- 目标区间：`stackRange = [stack − 10, stack + 10]`，`reachRange = [reach − 10, reach + 10]`（mm，容差常量 `FITTING_TOLERANCE_MM = 10`）。
- 偏差：`stackDelta = round1(frame.stack − stack)`（负 = 车架 stack 偏低，需加垫片；正 = 偏高，需减垫片）；`reachDelta = round1(frame.reach − reach)`（正 = 车架 reach 偏长，需缩短把立/换短把立；负 = 偏短）。
- 评分：`score = round1(clamp(100 − |stackDelta| × 1.0 − |reachDelta| × 1.2, 0, 100))`（reach 偏差对骑姿影响更大，权重 1.2）。
- 推荐：对 `catalog.ts` 全部 6 款车架计算 `FittingResult`，按 `score` 降序、次按 `|stackDelta| + |reachDelta|` 升序、再按 catalog 顺序稳定排序；前 3 名标 `recommended:true` 作为推荐列表（满足 1–3 名），其余车架仍保留在「全部车架偏差」列表并各有偏差徽标。
- 偏差徽标 `buildFittingBadge(axis, delta)`：`|Δ| ≤ 10mm` → `tone:'ok'`（如 `stack +0.2mm · 在 ±10mm 内`）；`10 < |Δ| ≤ 20mm` → `'warn'`；`|Δ| > 20mm` → `'danger'`。stack 偏低时建议垫片取 5mm 的倍数向上兜底（如 15.8mm → `stack 偏低 15.8mm · 建议 +15mm 垫片`）；reach 偏长/偏短给出缩短/加长把立建议值。

### 2.3 交互（fitting.vue + FittingPanel.vue）
- 入口：`workshop.vue` 侧栏顶部 `data-testid="fitting-entry"`（「📐 贴合 Fitting」），点击 `uni.switchTab({ url: '/pages/fitting/fitting' })`。
- fitting 页侧栏顶部 `data-testid="fitting-form"` 区块内为 FittingPanel：输入框 `fitting-height` / `fitting-inseam` / `fitting-torso` / `fitting-arm`，字段错误 `fitting-height-error` / `fitting-inseam-error` / `fitting-torso-error` / `fitting-arm-error` 与汇总 `fitting-errors`；按钮 `data-testid="fitting-calc"`（「计算贴合」）→ `computeFit()`；结果容器 `fitting-result`；推荐卡 `fitting-recommendation`（带 `data-frame-id`，显示 #排名、车架名、分数、定位、Δ 与两枚徽标）；全部车架 `fitting-frame-row`。
- 点击推荐卡（`@click="applyFrame(rec)"`）→ `applyFittingRecommendation(appStore, rec)` → `appStore.setFrame(frameId)`，并 `showToast('已应用车架「NAME」，所有面板已同步', 'success')`；fitting 页自身的几何/摘要（`state`、`summary` 等）与 workshop 页均通过 `appStore.subscribe` 响应同步；当前已应用车架卡片高亮。

## 3. F-NEW-002 组装兼容性检查（P0）

### 3.1 数据模型与规则（`src/features/compatibility.ts`）
`CompatibilityIssue { level:'error'|'warn', code, message }`；`code` 常量：`HOOKLESS_TUBE_CONFLICT` / `WHEEL_DEPTH_DIFF` / `CLIMB_CASSETTE_MISMATCH` / `FREEHUB_MISMATCH` / `AXLE_MISMATCH`。

| # | 规则 | catalog 数据支撑 | 级别 | 触发/跳过 |
| --- | --- | --- | --- | --- |
| ① | 无钩真空轮组 × 内胎使用冲突 | `WheelSet.feature` 含「无钩真空」可判定轮组属性；`BuildState`/catalog **没有**内胎/真空胎配置字段 | error（当显式提供 `tireSetup:'inner-tube'`） | UI 现状不传 `tireSetup` → 代码内注释「规则数据缺失跳过」，不误报；`options.tireSetup==='inner-tube'` 时前后任一轮组 `isHooklessVacuum` 命中触发，文案含轮组名、「无钩真空」、「内胎」、「真空胎/真空垫」 |
| ② | 前后轮圈高差 > 20mm | `WheelSet.depth`（`frontWheelId`/`rearWheelId` 对应轮组） | warn | `|front.depth − rear.depth| > 20` 触发（=20 不触发），文案「前后轮圈高差 25mm（前 58mm / 后 33mm，超过 20mm），混搭会产生操控差异…」 |
| ③ | 爬坡定位车架 × 飞轮最大齿不足 | `FrameModel.position` 含「爬坡」；`GroupSet.cassette` 用 `parseCassetteMaxCog`（如 `11-30T` → 30） | error（为使「error 阻止保存」在现有 UI 可达，规格未限定级别） | 爬坡定位车架且 `maxCog < 32` 触发，文案「飞轮与爬坡定位不符：AETHOS（轻量爬坡）搭配 ULTEGRA Di2 52/36T × 11-30T，最大齿 30T 低于爬坡建议 32T，建议改用 11-34T 及以上飞轮。」用例：AETHOS + ULTEGRA Di2（52/36T×11-30T）/ SRAM RED AXS（10-28T）触发；换 105 Di2 / DURA-ACE Di2（11-34T）不触发；非爬坡车架（TARMAC SL8 全能竞赛、ROUBAIX 长途耐力）+ 11-30T 不触发 |
| ④ | 预留塔基 / 轴径校验位 | 现有 `catalog.ts` 无 `freehub` / `axle` 字段 | error | 注释「规则数据缺失跳过」：`checkCompatibility` 运行期读取后轮/套件 `freehub` 与车架/轮组 `axle`，任一缺失即跳过该对比；catalog 补充字段后自动启用（`FREEHUB_MISMATCH`：后轮 HG × 套件 XDR；`AXLE_MISMATCH`：车架 12mm-thru × 后轮 QR）。未编造 catalog 字段，未改 `src/lib/**` |

- 规则①的 `tireSetup` 为可选 `CompatibilityOptions`，当前 UI 未接线（无内胎/真空胎数据字段），留待 `BuildState` 增字段后传入即可生效。
- 合规配置（默认装配：TARMAC SL8 + ROVAL RAPIDE CLX II 前后 + DURA-ACE Di2 11-34T）→ `checkCompatibility` 返回 `[]`。

### 3.2 保存闸门与提示（`workshop.vue` + `CompatibilityPanel.vue`）
- 自动运行：`compatibility = computed(() => checkCompatibility(state.value))`，任何配置变更即时重算；`CompatibilityPanel` 在 `issues.length > 0` 时渲染 `compat-panel` / `compat-issue`（`data-level`、`data-code`、`role="alert"`），合规时**不渲染任何节点、无提示**。
- 新问题出现：workshop 内 `watch(compatibility)` 记录已知 `code`，仅在新增问题时 `showToast(message, error ? 'danger' : 'warning')`，初始加载与无 change 不弹。
- error 阻止保存：`saveGarage()` 先 `saveGate(compatibility.value)`，`allowed === false` 时写入 `saveError`（行内 `compat-save-error`：`保存被阻止：<原因>`）、`showToast('保存被阻止：<原因>', 'danger')` 并直接 `return`，不调用 `appStore.saveBuild`；原因即 error 级 issue 的 `message`（多个 error 用 `；` 连接，仅列 error，不混入 warn）。解决 error 后 `watch` 清空 `saveError`。
- warn 允许保存：保存成功后在原有成功 toast 上追加「含 N 条兼容性警示」（`warning` tone）；车库卡 `garageMarks` 按已保存快照计算，带 warn → 「含警示」标签（`garage-compat-mark`），带 error（如历史数据）→ 「含错误」。
- 既有 `garage-save`、`share-link`、`garage-item`、`load`、`delete` 等 data-testid 与原功能均保留。

## 4. 验收项与单测对应

运行命令：`cd apps/uniapp && ../../node_modules/.bin/vitest run --config tests/vitest.config.ts tests/fitting.test.ts tests/compatibility.test.ts`

| 验收项 | 用例（文件） | 结果 |
| --- | --- | --- |
| 178/84 得到确定推荐（top3 = TARMAC SL8 / AETHOS / TARMAC SL7），目标值、每款偏差、评分可复算，VENGE stack 偏低给出垫片建议 | `fitting.test.ts` 第 1 例 | 通过（目标 stack 569.8 / reach 395.2；VENGE Δstack −15.8 → 「stack 偏低 15.8mm · 建议 +15mm 垫片」；全部 6 款评分按公式断言） |
| 边界：140/60、210/100 合法；height<140/>210、inseam<60/>100、非数值、跨高≥身高被拦截且无推荐；可选字段非法值拦截 | `fitting.test.ts` 第 2、3 例 | 通过 |
| 可选字段：缺失按默认比例估算并注明；提供时姿态系数与 reach 随公式变化 | `fitting.test.ts` 第 3 例 | 通过（torso 56 / arm 65 → posture 0.9908、stack 553.5、reach 419.8） |
| 点击推荐车架 → `store.setFrame` 写入，订阅者与摘要同步切换 | `fitting.test.ts` 第 4 例 | 通过（AETHOS 切换后 `getState/getSummary` 均为 logan-aethos，订阅序列含 logan-venge → logan-aethos） |
| 合规配置完全无提示、允许保存、无车库标记 | `compatibility.test.ts` 第 1、6 例 | 通过 |
| 规则② 复现「操控差异」warn 文案（25mm、超过 20mm），临界 20mm 不触发，warn 允许保存且车库卡「含警示」 | `compatibility.test.ts` 第 2 例 | 通过 |
| 规则③ 复现「飞轮与爬坡定位不符」error 文案，未解决时保存被阻止并返回原因；换合规飞轮后消除 | `compatibility.test.ts` 第 3、6 例 | 通过 |
| 规则① 无钩真空 × 内胎 error 文案；缺 tireSetup 数据时跳过不误报；有钩真空不触发 | `compatibility.test.ts` 第 4 例 | 通过 |
| 规则④ freehub/axle 缺字段跳过；补字段后启用并阻止保存 | `compatibility.test.ts` 第 5 例 | 通过 |

单测运行结果（2027-01-01 07:43:46 +08:00）：`Test Files 2 passed (2)  Tests 10 passed (10)`。

> 说明：门禁脚本的 testProbe 只扫描根 `tests/`、`apps/uniapp/scripts/`、`apps/uniapp/test-results/`，不扫描本代理写域内的 `apps/uniapp/tests/`，因此 `docs/acceptance/feature-gates.json` 中 F-NEW-001/002 的 `tests` 字段为 `[]`（信息项，不影响 status）；单测实际存在且已通过，可复跑命令如上。未在写域外另放副本。

## 5. 校验结果

| 校验 | 命令 | 结果 |
| --- | --- | --- |
| TypeScript | `cd apps/uniapp && npx tsc --noEmit` | exit 0 |
| 单测 | 见 §4 命令 | 2 文件 / 10 用例全部通过（初跑时 fitting 主测试手算期望 569.7 与实现 569.8 不符，核实为测试侧手算错误，已修正测试期望并复跑通过；实现未改） |
| 独立功能门禁 | `node tools/acceptance/feature-gates.mjs`（会重写 `docs/acceptance/feature-gates.{md,json}`） | exit 0；`F-NEW-001 Fitting 贴合建议` → **present**，证据 clause1 `apps/uniapp/src/components/FittingPanel.vue:154`、clause2 `apps/uniapp/src/pages/fitting/fitting.vue:12`；`F-NEW-002 组装兼容性检查` → **present**，证据 clause1 `apps/uniapp/src/components/CompatibilityPanel.vue:24`、clause2 `apps/uniapp/src/pages/workshop/workshop.vue:32`；汇总 `total=81 present=28 partial=19 missing=34`（含其他代理并行改动） |

## 6. 遗留与说明

1. **规则① 当前 UI 不触发**：`src/lib/types.ts` 的 `BuildState` 与 `catalog.ts` 均无「内胎/真空胎」配置字段（`src/lib/**` 只读），按规格「缺数据则跳过不误报」处理：`compatibility.ts` 已实现规则，仅当调用方传入 `options.tireSetup:'inner-tube'` 时评估；待 `lib` 侧补字段后在 `workshop.vue` 的 `checkCompatibility(state.value, { tireSetup })` 接线即可生效。
2. **规则④ 预留位**：`catalog.ts` 未新增 `freehub?/axle?` 字段（写域只读且不编造数据），运行期以可选扩展字段读取，缺字段跳过；已在单测中以覆盖对象验证补字段后的 `FREEHUB_MISMATCH` / `AXLE_MISMATCH` 与保存阻断，待 `lib/catalog.ts` 增加字段后无需改 `features/compatibility.ts` 即可启用。
3. **规则③ 级别决策**：规格要求「error 级阻止保存」但未指定爬坡×飞轮规则级别；因现有可复现的 error 规则仅③（①②为 warn/数据缺失、④为预留），为使 `garage-save` 的 error 阻断路径在现有数据下可实测可达，将③定为 `error`。如规格方另有分级意见，只需改 `checkCompatibility` 中该条 `level` 与单测断言。
4. **门禁 testProbe 未覆盖 `apps/uniapp/tests/`**：见 §4 说明；如需门禁 `tests` 字段非空，需由门禁维护方把 `apps/uniapp/tests/` 纳入扫描或由主会话统筹。
5. **并行验证边界**：本代理未启动服务、未跑 uni build、未做浏览器动态验收（按任务边界留给负责人）；动态验收（fitting 入口点击、保存 toast 等）待负责人统一执行。
