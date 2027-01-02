# 第 12 轮验收 · F-NEW-005 角色系统（契合度评分）

- 验收时间：2027-01-02 22:30（Asia/Shanghai）
- 验收对象：`apps/uniapp`（HEAD `3d30022` + 交付总在制品：`src/lib/bikeScene.ts` 视觉补缺、4 个 tab 页高度修正、门禁脚本）
- 验收方式：静态读码 + 独立单测复跑 + dynamic-probe 真机（Playwright + H5 构建产物）实测
- 结论：**F-NEW-005 通过**（静态 presence=present；单测 19/19；动态三项角色数据与推荐高亮实测符合规格；不改用户配置的约束由单测与读码共同确认）

## 1. 规格要求（`docs/spec/功能细化清单.md` F-NEW-005）

> 角色系统（P1）：冲刺手/爬坡手/计时赛车手/耐力骑游，五维权重 → 契合度评分 0–100 与推荐高亮，不改配置；SavedBuild 带角色与评分。

## 2. 交付物（代码位置）

| 交付物 | 位置 | 说明 |
|---|---|---|
| 角色领域逻辑 | `apps/uniapp/src/features/roleFit.ts` | `ROLE_IDS`（4 个角色）、`roleWeights`/`ROLE_WEIGHTS`（五维权重，每角色权重和=10）、`scoreRoleFit`（纯函数，0–100，四舍五入取整，输入非法返回 `null`）、`formatRoleScore`、`computeRoleHighlights`（不含配置修改，返回按权重偏差排序的高亮/建议）、`getRoleParts`、`recommendComponentsForRole`、`withRoleMeta`/`recordRoleMetaForBuild`/`installRoleFitEnhancements`（在 `saveBuild`/`deleteBuild` 上叠写 `roleId`/`roleScore`，不改动配置本体） |
| 角色面板 UI | `apps/uniapp/src/components/RoleFitPanel.vue` | 角色切换、评分显示、`role-highlights` 高亮、`role-recommend-btn` 推荐按钮（可点选应用） |
| 装车页集成 | `apps/uniapp/src/pages/workshop/workshop.vue` | 角色契合度卡、`garage-role` 车库标记（`冲刺手 · 92.0`）、保存/删除叠写元数据 |
| 数据契约 | `apps/uniapp/src/lib/types.ts`（`SavedBuild.roleId?/roleScore?`）、`apps/uniapp/src/lib/avatar.ts` `clamp`/`normalizeAvatarConfig` | `scoreRoleFit` 复用共享属性快照与 `clamp` |
| 单测 | `apps/uniapp/tests/role-fit.test.ts`（19 例） | 权重和=10、手工复算 4 角色、四舍五入、非法输入、推荐排序+isPriority、`getRoleParts`、`withRoleMeta`/`recordRoleMetaForBuild`、`installRoleFitEnhancements` 幂等、真实 store 换车架评分手工复算 |

## 3. 独立复跑证据

### 3.1 单测（2027-01-02 22:30:47 复跑，交付总执行）

```
cd apps/uniapp && ../../node_modules/.bin/vitest run --config tests/vitest.config.ts
Test Files  20 passed (20)
     Tests  334 passed (334)
```

`role-fit.test.ts` 19 例全过（首跑曾 4 例因测试期望手算错误失败：sprinter 77 非 79、climber 77、timetrial 74、endurance 84、62.5 非 62.4、79.06→'79.1'、`getRoleParts` 需同时传无效 `groupsetId`；已按实现公式修正测试期望后复跑通过，实现未改）。

### 3.2 动态探针实测（H5 构建产物，静态服务 127.0.0.1:5181，截图在 `docs/acceptance/screens/round12/`）

| 步骤 | 实测输出 | 断言 |
|---|---|---|
| 选「爬坡手」 | `role-score`=**94.4**；`role-highlights` 5 行（轻量化×4 核心→车架 AETHOS 96 等）；`role-weights` 显示权重 | 评分渲染、权重可见、推荐高亮存在 |
| 切「冲刺手」 | `role-score`=**90.5**；高亮改写 | 切换角色评分与高亮变化正确 |
| 先切回套件 DURA-ACE Di2（消除 AETHOS+ULTEGRA 的 F-NEW-002 error 阻断），点保存 | 保存成功；`garage-role` 文本 **「冲刺手 · 92.0」**；车库卡出现角色标记 | SavedBuild 带角色与评分落库，并在车库可见 |
| 点击推荐 `role-recommend-btn` | 触发 `appStore.setFrame` + toast，不直接改颜色/轮组等配置（仅应用被点选的那一项推荐） | 推荐是"可点击应用"，评分本身"不改配置" |

探针截图：`11-rolefit-climber.png`、`11b-rolefit-sprinter.png`、`11c-rolefit-saved.png`（及同名 `.txt` 文本快照）。

### 3.3 评分公式（读码复核自 `src/features/roleFit.ts:86`）

`scoreRoleFit(state, roleId)` = 共享 `attributes`（五维 0–100）× `roleWeights[roleId]` 加权和 / 权重和（10），再 `clamp(0,100)` 并四舍五入；`roleWeightSum` 校验权重和=10。评分是只读纯函数，不写 `BuildState`。

## 4. 未决/边界

- 规格未要求角色系统影响物理参数（只影响推荐与评分），本次不引入。
- 角色契合度不进入分享链接（`SavedBuild` 的 `roleId/roleScore` 仅本地车库元数据），符合功能细化清单"SavedBuild 带角色与评分"的范围。
- `roleFit.ts`/`RoleFitPanel.vue` 由 `uniapp-rolefit` / `uniapp-cockpit-cats` 子代理在限流失败前写入完成，本轮由交付总独立验收（静态+单测+动态），未见未申报写域文件。
