# 交付总验收结论 02（round 1：数据裁决落地 + 第一轮动态验收）

- 时点：2027-01-01 02:51 CST ｜ 验收对象：`apps/uniapp`（dev server 127.0.0.1:5179 实时源码）+ `docs/spec/` + 数据副本
- 证据：`docs/acceptance/gate-round1.md/.json`、`docs/acceptance/dynamic-round1.md/.json`、`docs/acceptance/screens/round1/*`（脚本 `tools/acceptance/dynamic-round1.mjs`，仅追加在 `tools/acceptance/` 与 `docs/acceptance/`，未改 `apps/**`、`src/**`）

## 1. 三项总目标判定（02:43 门禁 + 02:49 动态）

| 目标 | 判定 | 依据 |
| --- | --- | --- |
| ① 98% 现实还原度 | **FAIL** | 参数级可判分 63/63 PASS、0 FAIL（本轮数据裁决落地后 100%）；[待核] 23 项不计分；视觉级 V1–V8（45% 权重）未评分，静态 A 组红线 2 PASS / 5 FAIL / 2 UNKNOWN → 不能判达成 |
| ② 所有功能开发完成 | **FAIL** | presence：present 24 / partial 22 / missing 35（81 条）；F-NEW 2/12、视角 AC 2/23、角色 P0 1/9；动态 21 条断言 14 PASS / 7 FAIL |
| ③ 所有页面元素细节 100% 完善 | **FAIL** | 静态 37 项 PASS 8 / FAIL 26 / UNKNOWN 3；动态发现移动端横向溢出 25px、差值面板不显示、角色页占位 |

> 源码树指纹（apps/uniapp/src，18 文件）：`1415d8ae1575111e`，run-all 运行期间稳定；`tsc --noEmit` exit 0。

## 2. 本轮已完成：数据裁决落地（规格自洽 + 代码两副本一致）

- C1–C9 全部落地到 `src/catalog.ts` 与 `apps/uniapp/src/lib/catalog.ts`（两副本尾段逐字一致）：
  - bora-ultra-wto-60 weight 0.765 → **0.698**（回退错误硬修正；官方 C23 Disc 1395g）
  - zipp-454-nsw 0.679 → **0.700**；zipp-404-firecrest 0.735 → **0.7795**；zipp-353-nsw 0.628 → **0.654**；enve-ses-3-4 0.675 → **0.690**；enve-ses-6-7 0.775 → **0.7285**
  - logan-roubaix weight 0.920 → **0.825**；logan-aethos stack 577 → **565**
  - sram-red-axs cassette 10-36T → **10-28T**（与 2,496g 官方标准配置口径对齐）
- `docs/spec/现实还原规格.md` 同步：§2.2 几何表 11 行、§2.3 ROUBAIX 行、§3 轮组表 16 行与文末汇总（已核实 16 款、对重 [待核] 3 项、撤销 bora 硬修正）、§4 套件重量 4 项升为官方宣称 PASS、§7.1 P2/P3 口径、§2.3 车架重文末。
- 裁决来源清单与 URL 见 `docs/acceptance/data-adjudication.md`（官方级 18 对象、2 级 1、3 级 5；仍 [待核]：roval-rapide-clx-ii 精确对重、enve-ses-4-7、dt-swiss-arc-1100-50、logan-venge 车架重、logan-allez-sprint 车架重、SRAM 10-36T 重量）。
- 门禁脚本 `tools/acceptance/realism-data.mjs` 已同步：套件整组重量由 [待核] 改为按规格 "整组对重 N g" 判分（SRAM 齿数不匹配时强制 PENDING）；旧规格矛盾断言移除。
- **红旗清零**：上一轮 `lead-verdict-01` 指出的 bora-ultra-wto-60 误改已回退。

## 3. 本轮新增阻断项（动态验收发现，均为 P0/P1）

| ID | 缺陷 | 证据 | 归属 |
| --- | --- | --- | --- |
| D1 | **移动端横向溢出 25px，右侧内容被裁切**：`scroll-view.panel` 的 `uni-scroll-view` 为 content-box，`width: 390px` + `padding: 24rpx` → 渲染 415px，`docScrollW=415 > vw=390`。装车页五维分值、HUD 用时卡、能量条、赛道页右侧卡片均被右边缘裁掉 | `dynamic-round1` U2/U2b；`screens/round1/01-workshop.png`、`04-fitting.png`、`06-hud.png` | uni-app 页面层（workshop/paint/fitting/hud 共有 `.panel`） |
| D2 | **F-FITTING-004 试装差值面板不显示**：选择配件后 `.delta-row` 计数为 0，恒显示空态文案。根因：`fitting.vue` 中 `baseline` 为普通 `let`（非响应式），`baseSummary`/`deltas` 两个 computed 缓存 `null` 不重算 | `dynamic-round1` F2；`fitting.vue:172,177-192,305-307` | fitting.vue |
| D3 | **涂装页只有主色区**：无三页签（主色/副色/点缀）、分区配色、色值编辑、分拼、漆料/漆面、LOGO 独立着色、交换主副色（F-PAINT-001/003/004/005/006/007/008 全缺） | `dynamic-round1` P4；`paint.vue` 180 行 | paint.vue |
| D4 | **角色页仍为占位**（"角色系统开发中 · 功能占位 · 捏脸等人物自定义能力不提供"）：AvatarConfig/clamp、程序化人体、捏捏编辑器、3 预设、AvatarStore、姿态渲染、漆色联动、#b=&a= 分享全部缺失（角色 P0-1..9） | `dynamic-round1` R1；`role.vue:11` | 需求 8 实现（下一批） |
| D5 | **相机仅 2 档（跟拍/侧拍），无第一人称**；AC-1.1..1.5、AC-3.1..3.4、AC-S.2/S.3/S.4、AC-R.1..6 全缺 | `dynamic-round1` H4；`hud.vue:115,259-260` | 视角系统（需求 7 实现，下一批） |
| D6 | F-NEW-011 车把/码表/码表架分类仍为"后续开放"占位（P2） | `dynamic-round1` F5；`fitting.vue:163` | 待排期 |
| D7 | F-NEW-001 Fitting 贴合建议、F-NEW-002 组装兼容性检查（均为 P0）missing | `feature-gates`；`gate-round1.md` | 待排期 |
| D8 | uniapp 侧视觉红线与 token 未落地：无 `--lb-*` token、`box-sizing` 只作用于 `view`、hover/active/focus-visible/backdrop-filter 全 0 命中、圆角/阴影/时长不规范（root `src/styles.css` 已改 951 行但未移植到 uni-app 页面） | `gate-round1.md` C/D 组；`dynamic-round1` U2b | uni-app 页面层 |

## 4. 本轮通过的动态路径（14 条，供回归基线）

- 装车：6 车架、几何表 6 行、3D canvas 存在；切 AETHOS → 重量 4.54 kg、几何行 AETHOS 565 398 73.5° 74.3° 1008；保存车库 → `logan-cycling-builds-v1` 1 条 + garage-item 渲染；分享链接 → 剪贴板 `#b=eyJ2IjoxLCJmIjoibG9nYW4tYWV0aG9zIi…`。
- 涂装：24 色卡 + 6 预设；点 LOGAN 红 → 当前主色 LOGAN 红；点预设变色龙 → `#1F3D2B`。
- 赛道：取消试装回滚基线 AETHOS 正确；轮组分类 19 项；确认安装 toast"安装已确认，当前配置已保留"。
- HUD：开始/结束切换；↑ 加速 2.5s → 速度 7.5 km/h；录制 → "■ 停止录制"；无 pageerror/console error。

## 5. 下一步（交付总待办）

1. 等开发会话 wave A 收尾（visual-3d 仍改 `src/bikeScene.ts`）并提交推送；之后冻结快照重跑 `node tools/acceptance/run-all.mjs --out gate-round2`。
2. 把 D1（box-sizing 一行修复 + 全页面回归）、D2（baseline 改 ref / baseSummary 直接计算）作为 P0 缺陷反馈给开发侧；D3–D8 列为下一批实现任务。
3. 待 uni-app 重建后，用 `tools/acceptance/dynamic-round1.mjs` 复测（同脚本回归）；补 e2e 覆盖 F-NEW-001/002、导入导出、撤销重做、对比等 M1 行为项。
4. 视觉级 V1–V8 目检评分（三档 0/50/100）在功能与红线清理后执行；全部 PASS 前不得宣称 98% 或三目标达成。
