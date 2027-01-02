# loganBike 验收门禁总览（gate-round11）

> 生成时间：2027-01-02T21:22:05+08:00 ｜ 模式：full（含 tsc --noEmit） ｜ 目标：`apps/uniapp`（最终交付形态），根 `src/` 仅作旧版参考未纳入评分。
> 依据：docs/spec/ 五份规格（现实还原规格 §2–§7、视觉打磨规范 §五 A/B/C/D 与 §2 token、功能细化清单 §2/§3、视角与人物管理规格 §5、角色形象系统规格 P0/P1/P2）。
> 源码树指纹（apps/uniapp/src，41 个文件）：`ed2368297f2bd21c` ｜ 运行期间稳定
> 口径：参数 dev%=|catalog−real|/real×100，≤2% 记 PASS；[待核] 不计分但单列；UNKNOWN 不算通过；feature presence 只是静态初筛，**presence ≠ 行为通过**。

## 0. 本次运行

| 项 | 命令 | 结果 | 耗时/备注 |
| --- | --- | --- | --- |
| tools/acceptance/realism-data.mjs | node tools/acceptance/realism-data.mjs | exit 0 | 439ms |
| tools/acceptance/static-gates.mjs | node tools/acceptance/static-gates.mjs | exit 0 | 505ms |
| tools/acceptance/feature-gates.mjs | node tools/acceptance/feature-gates.mjs | exit 0 | 783ms |
| 类型检查（只读） | cd apps/uniapp && npx tsc --noEmit | PASS（exit 0，无输出） | 9055ms |

- 未通过/失败的子脚本：无

## 1. 三项总目标的当前判定

| 目标 | 判定 | 未通过条目计数 | 依据摘要 |
| --- | --- | --- | --- |
| ① 98% 现实还原度（参数级断言 + 视觉级评分） | **FAIL** | 未通过 0 ／ UNKNOWN 3 | 参数级：可判分 63 项，PASS 63，FAIL 0（通过率 100%），[待核] 23 项不计分；未过项：无。视觉级（权重 45%，V1–V8 solid/metallic/pearl/chameleon/crackle/道路/环境/天气）无法由静态脚本给分，必须目检/实测——本门禁记为 UNKNOWN，UNKNOWN 不算通过；静态 A 组红线 FAIL 2 项（aRedlineClean=false），A 组不干净按规格即拒收。故 98% 判定：FAIL（参数级未全过和/或视觉前置红线未清）。 |
| ② 所有功能开发完成 | **FAIL** | 未通过 9 | 静态符号 presence 初筛（apps/uniapp/src）：F-NEW-001..012 present 9/12（missing 1，partial 2）——P0 项：F-NEW-001=present，F-NEW-002=present；角色形象 P0 9 条：P0-1=partial，P0-2=present，P0-3=present，P0-4=present，P0-5=present，P0-6=present，P0-7=present，P0-8=present，P0-9=present；视角与人物管理 AC 23 条 present 18，第一人称（AC-1.1..1.5）、riderGroup/IK（AC-R.1..6）全部 missing/partial；注意：presence 只是初筛，present ≠ 行为通过，全部条目仍需 e2e 动态断言与人工目检。 |
| ③ 所有页面元素细节 100% 完善 | **FAIL** | 未通过 9 ／ UNKNOWN 3 | 视觉静态门禁 37 项：PASS 25 / FAIL 9 / UNKNOWN 3（通过率 67.6%）；A 组红线 FAIL 2、B 组 3D 打磨 FAIL 7、C 组组件规范 FAIL 0、D 组可访问性 FAIL 0；C 组：无 --lb-* token、圆角/阴影/时长 token 未落地、全来源 0 条 :hover/:active/transition/focus-visible/backdrop-filter；页面元素：workshop 缺少几何对比表/聚焦/查看模式/自动旋转/摄影/保存/指标悬浮/Toast；paint 缺少三页签/配色分区/色值/分拼/漆料/LOGO；fitting/hud 无任何交互元素（占位页）。另 3 项需目检/实测（HUD 2x 截图、paint 渐变 banding、CSS reduced-motion），不计通过。 |

### G1 参数级未通过明细（现实还原规格 §2.2 / §2.3 / §3 / §4）

| 组 | ID | 参数 | catalog | 规格真值 | dev% | 硬修正 | 代码证据 | 规格行 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |

参数级汇总（realism-data.json）：

| 组 | 总数 | 可判分 | PASS | FAIL | [待核] |
| --- | --- | --- | --- | --- | --- |
| geometry | 30 | 30 | 30 | 0 | 0 |
| frame-weight | 6 | 4 | 4 | 0 | 2 |
| wheels | 38 | 17 | 17 | 0 | 21 |
| groupset-teeth | 8 | 8 | 8 | 0 | 0 |
| groupset-weight | 4 | 4 | 4 | 0 | 0 |

> G1 视觉级（45% 权重）本门禁**无法给分**：静态 A 组红线只作前置拒收条件，V1–V8 需真实渲染截图评分（见 §4 需目检清单）。

### G3 视觉静态门禁分组（视觉打磨规范 §五）

| 组 | 检查数 | PASS | FAIL | UNKNOWN |
| --- | --- | --- | --- | --- |
| A 组 | 9 | 5 | 2 | 2 |
| B 组 | 15 | 8 | 7 | 0 |
| C 组 | 10 | 10 | 0 | 0 |
| D 组 | 3 | 2 | 0 | 1 |

| ID | 检查项 | 判定 | 证据摘要 |
| --- | --- | --- | --- |
| A2 | bikeScene.ts 内所有 CanvasTexture 的 anisotropy >= 8 | FAIL | apps/uniapp/src/lib/bikeScene.ts:655（anisotropy 8）；apps/uniapp/src/lib/bikeScene.ts:771（anisotropy 8）；apps/uniapp/src/lib/bikeScene.ts:852（anisotropy 8）；apps/uniapp/src/lib/bikeScene.ts:869（anisotropy 8）；apps/uniapp/src/lib/bikeScene.ts:888（anisotropy 8）；apps/uniapp/src/lib/bikeScene.ts:1024（anisotr |
| A6 | HUD 数字 2x 截图放大目检（边缘锐利、无重影） | UNKNOWN | apps/uniapp/src 下 19 个 .vue/.css/.scss；DOM 文本由浏览器按 DPR 栅格化（renderer DPR clamp 见 apps/uniapp/src/lib/bikeScene.ts:624） |
| A7 | 3D logo 贴花 2x 超采样（context.scale(2,2) + generateMipmaps） | FAIL | apps/uniapp/src/lib/bikeScene.ts:836；apps/uniapp/src/lib/bikeScene.ts:858 |
| A8 | paint 渐变分界处无色阶 banding（1024 高或抖动处理后目检） | UNKNOWN | apps/uniapp/src/lib/bikeScene.ts:646–877（paint 画布 1024×256） |
| B5 | 车架管为翼型/Kamm-tail 截面，无椭圆压扁感；管接头无 hard seam 黑缝 | FAIL | apps/uniapp/src/lib/bikeScene.ts:410 |
| B6 | 齿盘齿形平滑（渐开线近似 + 倒角），无折线锯齿反光闪点 | FAIL | apps/uniapp/src/lib/bikeScene.ts:529（gearGeometry 渐开线）；apps/uniapp/src/lib/bikeScene.ts:529 起 ExtrudeGeometry bevelEnabled:true |
| B7 | 轮胎/轮圈近景轮廓圆顺（radialSegments ≥32 / curveSegments ≥16） | FAIL | apps/uniapp/src/lib/bikeScene.ts:1483 TorusGeometry；apps/uniapp/src/lib/bikeScene.ts:1731 TorusGeometry |
| B8 | 无 BoxGeometry 冒充零件：卡钳/踏板/拨链器/把立为圆角或异形几何 | FAIL | apps/uniapp/src/lib/bikeScene.ts:1659（const linkGeometry = new THREE.BoxGeometry(0.02, 0.009, 0.012);）；apps/uniapp/src/lib/bikeScene.ts:1975（const brow = new THREE.Mesh(new THREE.BoxGeometry(0.014, browH, browW)）；apps/uniapp/src/lib/bikeScene.ts:1985（new THREE.BoxGeometry(0.028, 0.05 * (config.head. |
| B9 | 链节为圆角几何，特写不呈方块 | FAIL | apps/uniapp/src/lib/bikeScene.ts:1659 |
| B12 | 路面有沥青颗粒纹理，非纯色塑料感 | FAIL | apps/uniapp/src/lib/bikeScene.ts:2408（PlaneGeometry(8,300) 沥青面）；apps/uniapp/src/lib/bikeScene.ts:959；apps/uniapp/src/lib/bikeScene.ts:2404；apps/uniapp/src/lib/bikeScene.ts road material map=false |
| B13 | 天气切换（sunny→dusk→rain）为插值过渡（≥400ms），无硬切闪变 | FAIL | apps/uniapp/src/lib/bikeScene.ts:1338；apps/uniapp/src/lib/bikeScene.ts:1403（updateWeatherTween）；apps/uniapp/src/lib/bikeScene.ts:1407（0.8s 插值时长） |
| D1 | prefers-reduced-motion 下：3D 补间直落终点、toast/swatch 无动画、rec-pulse 停止 | UNKNOWN | apps/uniapp/src/App.vue:267；apps/uniapp/src/pages/fitting/fitting.vue:331；apps/uniapp/src/pages/hud/hud.vue:226；apps/uniapp/src/lib/bikeScene.ts:1264（motionQuery = matchMedia('(prefers-reduced-motion: reduce)')）；apps/uniapp/src/lib/bikeScene.ts:1265（motionQuery.matches 使用）；apps/uniapp/src/lib/bikeSc |

### G2 功能 presence 初筛（apps/uniapp/src，详见 feature-gates.md）

| 类别 | 条数 | present | partial | missing |
| --- | --- | --- | --- | --- |
| F-APP 现状 | 4 | 4 | 0 | 0 |
| F-WORKSHOP 现状 | 10 | 10 | 0 | 0 |
| F-PAINT 现状 | 8 | 8 | 0 | 0 |
| F-FITTING 现状 | 6 | 6 | 0 | 0 |
| F-HUD 现状 | 6 | 6 | 0 | 0 |
| F-DATA 现状 | 3 | 3 | 0 | 0 |
| F-NEW 新功能 | 12 | 9 | 2 | 1 |
| 视角与人物管理 AC | 23 | 18 | 3 | 2 |
| 角色形象 P0 | 9 | 8 | 1 | 0 |
| **合计** | 81 | 72 | 6 | 3 |

- F-NEW-001..012：F-NEW-001=present，F-NEW-002=present，F-NEW-003=present，F-NEW-004=present，F-NEW-005=missing，F-NEW-006=partial，F-NEW-007=present，F-NEW-008=present，F-NEW-009=present，F-NEW-010=present，F-NEW-011=partial，F-NEW-012=present
- 角色形象 P0：P0-1=partial，P0-2=present，P0-3=present，P0-4=present，P0-5=present，P0-6=present，P0-7=present，P0-8=present，P0-9=present
- 视角/人物 AC 非 present：AC-3.2=missing，AC-3.3=partial，AC-S.1=partial，AC-S.6=partial，AC-R.5=missing
- **presence 只是初筛：静态存在 ≠ 行为通过，每一条仍需 e2e 动态断言与人工目检；本报告对 G2 的 FAIL 判定只基于 presence 缺失（P0 断点），不对任何 present 条目背书。**

## 2. 未通过条目总数与 Top 10 阻断项

全量阻断项 **18** 条（P0 8 ／ P1 7 ／ P2 3），按严重度排序后 Top 10 如下（完整列表见 gate-round11.json → blockers）：

| # | 严重度 | 类别 | ID | 问题 | 证据/定位 | 修复建议 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | P0 | 视觉/页面门禁 A 组 | S:A2 | bikeScene.ts 内所有 CanvasTexture 的 anisotropy >= 8 | apps/uniapp/src/lib/bikeScene.ts:655（anisotropy 8）；apps/uniapp/src/lib/bikeScene.ts:771（anisotropy 8）；apps/uniapp/src/lib/bikeScene.ts:852（anisotropy 8）；apps/uniapp/src/lib/bikeScene.ts:869（anisotropy 8）；apps/uniapp/src/lib/bikeScene.ts:888（anisotropy 8）；apps/uniapp/src/lib/bikeScene.ts:1024（anisotropy maxAnisotropy）；apps/uniapp/src/lib/bikeScene.ts:1077（anisotropy maxAnisotropy）；apps/uniapp/src/lib/bikeScene.ts:1092（anisotropy maxAnisotropy）；apps/uniapp/src/lib/bikeScene.ts:1107（anisotropy maxA |  |
| 2 | P0 | 视觉/页面门禁 A 组 | S:A7 | 3D logo 贴花 2x 超采样（context.scale(2,2) + generateMipmaps） | apps/uniapp/src/lib/bikeScene.ts:836；apps/uniapp/src/lib/bikeScene.ts:858 |  |
| 3 | P0 | 视角/人物 AC | AC-3.2 | FOV 随速度 40°→52° 连续过渡（presence=missing） | FOV 动态过渡:0 命中 |  |
| 4 | P0 | 视角/人物 AC | AC-3.3 | 摇车时镜头侧向偏摆 ≤0.3m 且与车体同频（presence=partial） | 镜头侧向偏摆随摇车:0 命中；车体摆幅 swayAmp:apps/uniapp/src/lib/bikeScene.ts:2675 |  |
| 5 | P0 | 视角/人物 AC | AC-S.1 | 任意两模式切换 0.8s±0.05s smoothstep，位置与 target 同步（presence=partial） | 0.8s 时长:0 命中 |  |
| 6 | P0 | 视角/人物 AC | AC-S.6 | prefers-reduced-motion 时视角切换硬切（≤1 帧）（presence=partial） | reducedMotion 视角切换硬切:0 命中；场景层 reducedMotion 硬切（仅跟拍 lerp）:apps/uniapp/src/lib/bikeScene.ts:2237 |  |
| 7 | P0 | 视角/人物 AC | AC-R.5 | heightCm 150→195 第一人称视点眼高差 ≥0.15m 无穿模（presence=missing） | 身高→眼高映射:0 命中 |  |
| 8 | P0 | 角色形象系统 P0 | P0-1 | AvatarConfig 数据模型与 clamp 校验（src/avatar/types.ts + clamp）（presence=partial） | avatar clamp 校验:0 命中 |  |
| 9 | P1 | 视觉/页面门禁 B 组 | S:B5 | 车架管为翼型/Kamm-tail 截面，无椭圆压扁感；管接头无 hard seam 黑缝 | apps/uniapp/src/lib/bikeScene.ts:410 |  |
| 10 | P1 | 视觉/页面门禁 B 组 | S:B6 | 齿盘齿形平滑（渐开线近似 + 倒角），无折线锯齿反光闪点 | apps/uniapp/src/lib/bikeScene.ts:529（gearGeometry 渐开线）；apps/uniapp/src/lib/bikeScene.ts:529 起 ExtrudeGeometry bevelEnabled:true |  |

## 3. 规格自相矛盾 / 与代码不符（供交付总裁决）

### 3.1 规格自相矛盾 / 规格歧义（需裁决）

1. 角色形象系统规格（未实现、全为规划）与功能细化清单 §3 F-NEW-005（角色系统：冲刺手/爬坡手权重评分）不是同一系统：前者为 3D 形象捏人，后者为角色契合度评分；验收时需分别计分，不能互相抵扣
2. 现状规格（功能细化清单 §2）要求 4 视图（AppView 4 值）与 tabBar 4 页签，但交付形态 apps/uniapp/src/pages.json 注册 5 个页（新增 pages/role/role），role 页在规格中无对应页面定义 → 页面数与视图模型不一致，需交付总裁决。
3. 规格 A 组红线 vs 3D 打磨项：B3（clearcoat）与 B14（2048 shadow map）静态 PASS 仅代表代码参数达标，画面观感仍需目检。

### 3.2 规格表 catalog 列与当前代码不一致（规格表记录的是修正前旧值；代码已被并行修正，规格表未同步）

无

> 说明：§2.2 / §3 规格表的"catalog 列"是写规格时旧代码的快照；当前 apps/uniapp/src/lib/catalog.ts 已被并行修正到与"真实值"一致，因此出现"规格表 catalog 列 ≠ 当前代码"。判定以"真实值"为准，规格表 catalog 列建议同步刷新。

## 4. 需目检 / 实测 / 动态 e2e 清单（本门禁无法自动判定）

- 【静态 UNKNOWN】A6 HUD 数字 2x 截图放大目检（边缘锐利、无重影） —— apps/uniapp/src 下 19 个 .vue/.css/.scss；DOM 文本由浏览器按 DPR 栅格化（renderer DPR clamp 见 apps/uniapp/src/lib/bikeScene.ts:624）
- 【静态 UNKNOWN】A8 paint 渐变分界处无色阶 banding（1024 高或抖动处理后目检） —— apps/uniapp/src/lib/bikeScene.ts:646–877（paint 画布 1024×256）
- 【静态 UNKNOWN】D1 prefers-reduced-motion 下：3D 补间直落终点、toast/swatch 无动画、rec-pulse 停止 —— apps/uniapp/src/App.vue:267；apps/uniapp/src/pages/fitting/fitting.vue:331；apps/uniapp/src/pages/hud/hud.vue:226；apps/uniapp/src/lib/bikeScene.ts:1264（motionQuery = matchMedia('(prefers-reduced-motion: reduce)')）；apps/uniapp/src/lib/bikeScene.ts:1265（motionQuer
- 【静态 PASS 但含目检/实测要求】A1 全局 CSS 无 font-size <10px（rpx 换算：375px 视口 1rpx=0.5px） —— 注：按 375px 基准换算，20rpx=10px 恰达红线；更窄屏（<375px）会缩到 <10px，需实测。全部 unit 为 rpx：rpx/px。
- 【静态 PASS 但含目检/实测要求】A4 接触阴影源贴图 ≥512×256 —— 注：实测 512×256，低于红线 512×256
- 【静态 PASS 但含目检/实测要求】B2 ACES tone mapping + SRGB 输出不变，截图色彩无过曝死白/死黑 —— 注：静态确认 ACES + SRGB 均保留（配置级 PASS）；"无过曝死白/死黑"的截图色彩观感本身需目检，视觉级判定仍归 UNKNOWN。
- 【静态 PASS 但含目检/实测要求】B3 车漆有 clearcoat 高光反射（旋转车身时高光滑过表面） —— 注：paintMaterial 为 MeshPhysicalMaterial 且 set clearcoat/clearcoatRoughness；applyPaint 按 finish 调整 clearcoat。高光"滑过表面"的观感需目检（UNKNOWN）。
- 【静态 PASS 但含目检/实测要求】B14 阴影无锯齿（2048 shadow map + normalBias 0.02 下软边） —— 注：静态配置到位（2048×2048 + normalBias 0.02 + PCFSoftShadowMap）；软边观感需目检（UNKNOWN 部分）。
- 【视觉级 V1–V8】solid / metallic / pearl / chameleon / crackle / 道路 / 环境 / 天气 视觉评分（权重 45%）无法静态取证，需浏览器实渲染截图评分（视觉打磨规范 §五 A/B + 现实还原规格 §7）。
- 【动态 e2e】F-NEW-001/002 行为、F-WORKSHOP-006..010 场景交互、F-DATA-001..003 车库/分享、F-PAINT 分区/分拼着色结果、F-HUD 遥测/录制——需真实浏览器 e2e 与人工目检；仓库内仅有根 tests/{catalog,share}.test.ts、e2e.cjs（针对旧 src）与 apps/uniapp/scripts/smoke.cjs（5 页签冒烟，需要 dev server），无覆盖新功能的测试。
- 【视角 AC 动态项】AC-3.1 急刹 1.5s 稳定无过冲、AC-3.3 镜头侧摆 ≤0.3m、AC-S.1 0.8s±0.05s smoothstep、AC-S.3 遥测连续、AC-S.5 PNG/WebM 实际内容、AC-V.1 拖拽打断 tween —— 均需动态录制/采样实测。
- 【运行时性能与目检】CanvasTexture 锐度/HUD 数字 2x 截图、paint 渐变 1024 高 banding、prefers-reduced-motion 下 3D 补间（CSS 侧 0 条媒体查询）、DPR clamp 仅 min(dpr,2) 无 <480px→3 分支、本机 DPR 与 setPixelRatio 实际生效值需实测。

## 5. 复现

```bash
node tools/acceptance/run-all.mjs                 # 全量（含 tsc --noEmit）→ gate-latest.md/.json
node tools/acceptance/run-all.mjs --script-only   # 仅脚本（跳过 tsc）
node tools/acceptance/run-all.mjs --out gate-baseline
```

子报告：`docs/acceptance/realism-data.md`（逐项真值表）、`docs/acceptance/static-gates.md`（逐条 PASS/FAIL/UNKNOWN + 证据）、`docs/acceptance/feature-gates.md`（presence 矩阵）。说明与口径见 `tools/acceptance/README.md`。