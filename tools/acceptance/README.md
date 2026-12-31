# loganBike 只读验收门禁（tools/acceptance）

一套**可重复运行、只读、零新增 npm 依赖**的验收门禁脚本，用于对最终交付形态 `apps/uniapp` 的三项交付目标给出可核验的判定：
① 98% 现实还原度（参数级断言 + 视觉级评分） ② 所有功能开发完成 ③ 所有页面元素细节 100% 完善。
根目录 `src/` 是旧版参考实现，**不纳入评分**；`apps/uniapp/src/lib/{bikeScene,catalog,store,types,share}.ts` 由旧版原样拷贝而来，因此旧版的视觉/功能缺口会原样出现。

## 文件清单

| 文件 | 作用 | 产物 |
|---|---|---|
| `lib/util.mjs` | 公共工具：只读文件收集、行号扫描、md 表格、JSON 落盘 | — |
| `realism-data.mjs` | 目标① 参数级：用 esbuild 打包并 import `apps/uniapp/src/lib/catalog.ts`（失败回退正则解析），逐行对照 `现实还原规格.md` §2.2 几何真值表（6×5）、§2.3 车架重量、§3 轮组 depth/weight、§4 套件齿数口径 | `docs/acceptance/realism-data.{json,md}` |
| `static-gates.mjs` | 目标③ 视觉/页面：对 `apps/uniapp/src` 扫描判定 `视觉打磨规范.md` §五 A/B/C/D 共 37 条可静态检查项（A 9 / B 15 / C 10 / D 3） | `docs/acceptance/static-gates.{json,md}` |
| `feature-gates.mjs` | 目标② 功能：presence 静态初筛矩阵——`功能细化清单.md` §3 F-NEW-001..012、§2 现状规格 F-APP/F-WORKSHOP/F-PAINT/F-FITTING/F-HUD/F-DATA 共 37 条、`视角与人物管理规格.md` §5 AC ×23、`角色形象系统规格.md` P0 ×9（共 81 条） | `docs/acceptance/feature-gates.{json,md}` |
| `run-all.mjs` | 串联以上三脚本 + 在 `apps/uniapp` 下执行 `npx tsc --noEmit`（只读）；汇总三项总目标判定、未通过计数、Top 拒收清单、规格矛盾、需目检清单、源码树指纹 | `docs/acceptance/gate-latest.{md,json}`（`--out` 可改基名） |
| `docs/acceptance/gate-baseline.{md,json}` | 首次全量运行的基线快照（含当时源码树 sha256 指纹） | 基线 |

> `tools/acceptance/.cache/catalog.bundle.mjs` 是 esbuild 打包 catalog.ts 的中间产物，可随时删除重建。

## 使用

```bash
# 全量（脚本 + tsc --noEmit）→ docs/acceptance/gate-latest.md / gate-latest.json
node tools/acceptance/run-all.mjs

# 仅脚本，跳过 tsc（不依赖 TypeScript 可执行文件）
node tools/acceptance/run-all.mjs --script-only

# 写基线或任意基名
node tools/acceptance/run-all.mjs --out gate-baseline

# 单独运行
node tools/acceptance/realism-data.mjs
node tools/acceptance/static-gates.mjs
node tools/acceptance/feature-gates.mjs
```

- 依赖：根目录已有 `node_modules/playwright` 不用于本门禁；只用 `apps/uniapp/node_modules/esbuild`（打包 `catalog.ts`，仅缓存到 `tools/acceptance/.cache/`）与 Node 内置模块；`tsc` 用 `apps/uniapp/node_modules/.bin/tsc`（通过 `npx tsc --noEmit`）。
- **只读保证**：只写 `tools/acceptance/**` 与 `docs/acceptance/**`；不修改 `apps/**`、`src/**`、`docs/spec/**`、根配置；不做 git 操作；**不启动/不占用 5179、4178 端口**；**不运行 uni 构建**（避免覆盖 dist）；类型检查仅 `tsc --noEmit`（不产出任何文件）。
- 复现前提：源码树在运行期间不被改动。`run-all.mjs` 在运行前后对 `apps/uniapp/src` 计算 sha256 指纹（`sha256(相对路径 + NUL + 内容)`，覆盖 .ts/.vue/.js/.json/.scss/.css），写入报告 `srcSnapshot.stableDuringRun`。若为 `false`，说明有其他会话并发修改，该报告只是**时点快照**，需在冻结的源码树上重跑才是严格基线。

## 口径（先读再判）

### 1. 现实还原参数级（`realism-data.mjs`）
- `dev% = |catalog − real| / real × 100`，**≤2% 记 PASS**，>2% 记 FAIL（规格 §7.1）。
- 真值逐行取自规格表，不取记忆：§2.2 几何真值表（56 号，6 款 × stack/reach/headAngle/seatAngle/wheelbase）；§2.3 车架重量（SL8 685g、AETHOS 585g、SL7 800g，其余三款 `[待核]`）；§3 轮组 depth/weight（规格表"判定"列为硬修正的按"修正后真值"计，仅 `roval-rapide-clx-ii` 给出框高真值）；§4 套件齿数（catalog crank/cassette 必须落在真实可选清单内）。
- 状态三态：`PASS` / `FAIL` / `PENDING`（规格标 `[待核]`、不计分，但单独列出）。`FAIL` 中 `hardFix=true` 的为规格硬修正项。
- 规格自身矛盾（如 §3 文末"硬修正 2 条 / [待核] 12 项"与逐行数不符、§7.1 声称可判分项多于真值实际给出项）由脚本写入 `contradictions`，供交付总裁决，不作为脚本错误。

### 2. 视觉/页面静态门禁（`static-gates.mjs`）
- 每条检查输出 `PASS` / `FAIL` / `UNKNOWN` 与证据（`文件:行号` 或计数），**UNKNOWN 不算通过**；`passRate = PASS / total`。
- A 组（红线）任一条 FAIL 或 UNKNOWN 即 `aRedlineClean=false`，按视觉打磨规范即拒收。
- 静态检查的固有边界：只能检查源码里可确证的代码事实（如 `anisotropy=4`、`new THREE.BoxGeometry` 使用、CSS 规则计数、token 是否出现）。**画面观感类**（HUD 数字 2x 截图锐度、paint 渐变 1024 高 banding、DPR 实际生效、对比度在真实渲染色下的观感、骑行/摇车/天气插帧实际观感）标记 `UNKNOWN` 并注明"需目检/实测"；另有若干 3D 项虽静态命中 PASS，仍在 `note` 中标明需目检/实测。
- rpx 换算口径：按 375px 视口 `1rpx = 0.5px`；`font-size < 10px` 等价于 `rpx < 20`。20rpx 恰为 10px，更窄屏会跌破，需实测。

### 3. 功能 presence 初筛（`feature-gates.mjs`）
- 每条列出所需符号/路由/控件子句；全部满足 → `present`，部分满足 → `partial`，全无 → `missing`。证据为 `文件:行号` 或 `0 命中`。
- **presence 只是静态初筛：静态存在 ≠ 行为通过。** `present` 只表示代码里有对应符号/控件，不表示状态机、边界、异常处理、视觉结果满足规格；所有条目仍需 e2e 动态断言与人工目检。脚本对 F-NEW / AC / P0 的 `present` 不给“功能完成”背书。
- 单页 UI 类探针限定在对应页面文件内（`fileScope`），避免被场景层同名符号误命中；场景层已有但页面未接线的能力记为 `partial`（如 `focus()/setViewMode()/snapshot()` 存在但 workshop 无按钮）。
- 负向断言（如"照片上传入口不出现死入口"）：全源码 0 命中即满足该子句，并在证据列写明"0 命中（符合不出现要求）"。
- 测试标记：同时扫描 `tests/`、`apps/uniapp/scripts/`、`apps/uniapp/test-results/` 中出现该功能 ID/关键字的测试文件；仓库现状对新功能几乎 0 命中。

### 4. 三项总目标判定（`run-all.mjs`）
| 目标 | 判定规则 |
|---|---|
| G1 98% 现实还原 | 参数级任一可判分项 FAIL，或静态 A 组存在 FAIL/UNKNOWN → **FAIL**；参数级全过但视觉级（V1–V8，权重 45%）未有实测评分 → 记 **UNKNOWN**（不算通过）。视觉级评分本身不在本门禁能力内，需真实渲染截图 + 视觉打磨规范 A/B + 现实还原规格 §7 评分表。 |
| G2 所有功能开发完成 | F-NEW / 角色 P0 / 视角 AC 任一非 `present` → **FAIL**（静态初筛即可证伪）；全部 present 也只能记 **UNKNOWN**（需 e2e 才能升级为 PASS）。 |
| G3 所有页面元素细节 100% | 静态门禁任一 FAIL/UNKNOWN，或现状 UI 条目非 `present` → **FAIL**。 |

- 未通过条目计数：G1 = 参数级 FAIL 数（另列 UNKNOWN 数）；G2 = F-NEW + 角色 P0 + 视角 AC 中非 present 的条数；G3 = 静态 FAIL 数 + workshop/paint/fitting/hud 现状条目非 present 数（另列 UNKNOWN 数）。
- Top 拒收清单：汇总参数级 FAIL、静态 A/B/C/D FAIL、F-NEW/AC/P0 非 present、现状规格缺口，按 P0→P1→P2 排序取前 10；全量写入 `gate-*.json → blockers`。严重度映射：参数级 FAIL/静态 A/F-NEW P0/AC/角色 P0 → P0；静态 B/C/D 与现状缺口 → P1；F-NEW P1/P2 → P2。

## 哪些项需要动态测试 / 人工目检（本门禁无法自动判定）

- **视觉级 V1–V8（权重 45%）**：solid / metallic / pearl / chameleon / crackle / 道路 / 环境 / 天气 的观感评分，需真实浏览器渲染 + 截图评分。
- **3D 画质目检**：HUD 数字 2x 截图锐度；paint 渐变 1024 高 banding；CanvasTexture 在全屏放大下的清晰度；碳纤维编织/金属拉丝、车漆 clearcoat 高光流动、齿盘/链条/轮胎近景轮廓；骑行模式投影与阴影锯齿（2048 map 是静态事实，画面需实测）。
- **动态行为（e2e）**：F-NEW-001/002 的输入→结果正确性；F-WORKSHOP 聚焦/查看模式/自动旋转/摄影/保存的交互与场景效果；F-PAINT 分区/分拼/漆料/LOGO 的实际着色；F-DATA 车库持久化与分享链接往返；F-HUD 遥测/键盘/录制（MediaRecorder 产物可播放）；视角 AC 的动态断言（AC-3.1 急刹 1.5s 稳定无过冲、AC-3.3 镜头侧摆 ≤0.3m、AC-S.1 0.8s±0.05s smoothstep、AC-S.3 遥测连续、AC-S.5 PNG/WebM 实际内容、AC-V.1 拖拽打断 tween）；角色 AC-R.1..6 的姿态/IK/材质/存储。
- **运行时环境**：DPR 实际生效（目前 `min(dpr,2)` 两处，无 `<480px→3` 分支）、`prefers-reduced-motion` 下 CSS 过渡/动画降级（CSS 侧当前 0 条媒体查询，3D 有 reducedMotion 分支）、真实窄屏（<375px）下 20rpx=10px 字号是否跌破红线。
- **交互态视觉**：`:hover` / `:active` 按压观感、toast 四语义变体、滑块 track/thumb 三端观感、focus-visible 环、真实渲染色下的文本对比度。

## 当前仓库现状与已知注意事项（基线时点）

- 仓库内已有测试均不覆盖新功能：根 `tests/catalog.test.ts`、`tests/share.test.ts`、`tests/e2e.cjs`（针对旧 `src/`）与 `apps/uniapp/scripts/smoke.cjs`（5 页签冒烟，需要 dev server 在 5179）。本门禁不启动它们。
- `apps/uniapp/src/pages.json` 注册 5 个页面（新增 `pages/role/role`），现状规格要求 4 视图 4 页签，页面数与 `AppView`（4 值）不一致——已写入规格矛盾/裁决项。
- 并行开发期间 `apps/uniapp/src` 可能被其他会话修改；`gate-latest` 每次运行以最新源码树为准，比较前后两次结果前先核对 `srcSnapshot` 指纹，或先冻结源码树再跑 `--out`。
- 规格中 `视觉打磨规范.md` §五 B 组部分项（B3/B14 等）的静态 PASS 只代表"代码参数符合"，不代表画面观感达标；以 `static-gates.md` 各条 `note` 为准。
