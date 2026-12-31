# 交付总验收结论 01（2027-01-01 02:42 CST）

> 角色：交付总（独立于开发会话 d013）。口径：只认可回读证据；presence ≠ 行为通过；UNKNOWN 不算通过。
> 基线：`docs/acceptance/gate-baseline.md`（源码树指纹 `81fb7ea8b7db2ea1`，18 文件，02:37:58 冻结时点）。开发会话正在并发改动 `apps/uniapp/src`，有效基线需在其 wave A 结束后重跑 `node tools/acceptance/run-all.mjs`。

## 1. 三项目标判定（当前）：全部 FAIL

| 目标 | 判定 | 关键数字 | 主要缺口 |
| --- | --- | --- | --- |
| ① 98% 现实还原度 | **FAIL** | 参数级 47/48 可判分 PASS（97.92%，38 项 [待核] 不计）；视觉级 V1–V8（45% 权重）UNKNOWN；静态 A 组红线 2/9 | 参数 1 项 FAIL；视觉未实测；A 红线（anisotropy/bumpMap/接触阴影/logo 超采样/canvas filter）未清 |
| ② 所有功能完成 | **FAIL** | F-NEW present 2/12；角色 P0 1/9；视角 AC 2/23；现状 37 条 present 24/partial 22/missing 35；非 present 合计 39 条 | F-NEW-001/002（P0）缺失；相机三态/人物管理/IK/3D 捏人全部未开工；旧 UI 能力 5 大块未迁移 |
| ③ 页面元素细节 100% | **FAIL** | 静态 8/37 PASS（21.6%）；UNKNOWN 3；缺口审计 implemented 0/49 | 无 --lb-* token、Toast、hover/active/focus-visible；涂装/装车/车库/分享交互未接线；移动端截断 |

## 2. 给开发侧的阻断项（按优先级，来源 gate-baseline §2 + gap-audit + realism-audit）

**P0（不修无法验收）**
1. F-NEW-001 Fitting 贴合建议（身高/跨高 → 推荐车架 + 确定推荐值 + 非法输入拦截）；F-NEW-002 组装兼容性检查（CompatibilityIssue error 阻存、warn 标记）。
2. 涂装页完整交互：三页签、4 分区色编辑/HEX、预设高亮、漆料漆面预览、分拼、LOGO 独立着色、交换/重置。
3. 装车舞台：几何对比表、套件齿比、部件聚焦、查看模式整车/分解、自动旋转、摄影 PNG、指标悬浮明细、Toast（F-APP-004）。
4. fitting/hud/role 三个占位页业务化；HUD 遥测/录制/环境/相机；fitting 天气三档+试装+确认回滚（Esc）；role 切到 3D 捏人入口。
5. 车库/方案保存/分享链接/导入导出（F-DATA-001..003、F-NEW-003/009/010）。
6. 3D 视觉红线全部：anisotropy≥8、独立 bump/roughness、接触阴影≥512×256、logo 2x、禁 canvas filter；B 组 11 项（碳纤/拉丝纹理、Kamm 管、牙盘、轮胎段数、圆角链节、树冠、骑行阴影、沥青纹理、天气插值、虚线合批）。
7. C/D 组：token 落地、hover/active、focus-visible、reduced-motion、对比度 ≥4.5:1。
8. 视角与人物：三态相机（follow/front/firstPerson + tweenCamera 打断）、RiderProfile CRUD、RiderGroup IK/摇车/高度/三天气/爆炸隐藏。
9. 角色形象 P0：AvatarConfig+clamp、程序化人体渲染（≤2 万面）、捏捏编辑器、3 预设、AvatarStore（新键 `logan-cycling-avatars-v1`）、HUD 形象切换、jersey 漆色联动、`#b=&a=` 双段编码兼容。

**P1/P2**：F-NEW-004..012（P1: 导出/试骑对比/角色契合度/车库增强；P2: 天气物理联动/真实飞轮级差/撤销重做/分享粘贴/车把码表分类/HUD 成就）。

## 3. 数据真实性问题（待裁决，红旗）

- 开发会话 data-fidelity 已按规格把 `bora-ultra-wto-60.weight` 0.698 → 0.765（对重 1530 g 口径）。但独立审计直取 Campagnolo 官网现行 Bora Ultra WTO 60 **C23 Disc** 页为 **1395 g**（单轮 697.5 g ≈ catalog 原值 0.698）。**规格"硬修正"可能把正确数据改错**，必须先锁代际再定。
- 规格/审计分歧：ENVE SES 6.7（0.7285 新款 vs 旧代 [待核]）、ENVE SES 3.4 新款 690 g（catalog 675，−2.17%）、Zipp 454 NSW 700 g（catalog 679，−3.0%）、Zipp 353 NSW 654 g（catalog 628，−4.0%）、Roubaix SL8 车架 825 g（catalog 920，+11%）、Tarmac SL7 stack 555 vs 565。
- 已由 `data-adjudicator` 代理逐项联网核实中（输出 `docs/acceptance/data-adjudication.md`）。裁决前，不把 0.765 当作真实还原。

## 4. 规格自身需修订（门禁检出，供规格维护）

- §7.3 权重 55+34+16=105% ≠ §7.2；"轮组硬修正 2 条"与表内不一致；P2 6 项可判实为 3 项（3 项 [待核]）；P3 19 项可判实为 1 项。
- §2.2 真值表 catalog 列已过期（6 处）；AETHOS/SL7 seatAngle 判未过算术有误；rapide-clx-ii 待核却判 PASS。
- 角色系统（AvatarConfig/捏人）与 F-NEW-005 角色类型（冲刺手等契合度）是两套系统，需分开验收。

## 5. 验收纪律（后续每轮）

1. 冻结源码树 → `node tools/acceptance/run-all.mjs --out gate-roundN`；指纹前后一致才算有效基线。
2. 参数级 + 静态门禁 + 功能 presence 只是初筛；**动态 e2e（Playwright/浏览器）与目检截图评分 V1–V8 必须做**，UNKNOWN 保持 UNKNOWN。
3. 每轮记录：已修/新修/回退/引入回归；未过条目原样带入下一轮，不降低门槛。
4. 只有三项判定全部 PASS（参数级满分带内、视觉级 ≥95 且有实测依据、功能与细节无 missing/FAIL）才更新 goal complete。
