# 第 12 轮验收 · F-NEW-011 车把/码表/码表架分类开放

- 验收时间：2027-01-02 22:30（Asia/Shanghai）
- 验收对象：`apps/uniapp`（HEAD `3d30022` + 交付总在制品）
- 验收方式：静态读码 + 全量单测复跑（20 文件 / 334 例通过，含 `tests/cockpit-categories.test.ts`）+ dynamic-probe 真机实测
- 结论：**F-NEW-011 通过**（三类各 ≥2 款可试装、可保存、可分享；旧链接（无 hb/cp/mt 字段）加载保持默认/不报错）

## 1. 规格要求（`docs/spec/功能细化清单.md` F-NEW-011）

> 车把/码表/码表架分类开放（P2）：Handlebar/Computer/Mount 各 ≥2 款可试装保存分享、旧链接兼容。

## 2. 交付物（代码位置）

| 交付物 | 位置 | 内容 |
|---|---|---|
| 座舱目录 | `apps/uniapp/src/lib/catalog.ts:503-580` | `HANDLEBARS`：`compact` 紧凑弯把、`aero` 气动弯把；`COMPUTERS`：`basic` 码表基础款、`gps-pro` GPS 专业码表；`MOUNTS`：`out-front` 前置延伸码表架、`stem-mount` 把立直装码表架（含规格/价格/重量/说明，标"工程示意"） |
| 类型 | `apps/uniapp/src/lib/types.ts` | `HandlebarModel`/`HandlebarShape`、`ComputerModel`/`ComputerScreen`、`MountModel`/`MountStyle`；`BuildState.handlebarId?/computerId?/mountId?` |
| 状态写入 | `apps/uniapp/src/lib/store.ts:314-330`、`accessoryOk` | `setAccessory(kind, id|null)`；id 为 null/无效则清除对应字段；校验只接受目录内 id |
| 赛道内改装分类 | `apps/uniapp/src/pages/fitting/fitting.vue:197`（`CATEGORIES = ['complete','wheels','groupset','handlebar','computer','mount']`）、`:203-205` 中文标签、`:272-330` 三类选项渲染（各含"未装"空选项 + 目录条目，选中态由 `state.handlebarId/computerId/mountId` 决定） |
| 分享兼容 | `apps/uniapp/src/lib/share.ts:25-32` 编码 `hb`/`cp`/`mt` 三段；`:71-77` 解码，仅在 `isKnownAccessoryId` 命中时写入，缺字段/未知 id 不写、不抛错（旧 `#b=` 链接天然兼容） |
| 单测 | `apps/uniapp/tests/cockpit-categories.test.ts` | 目录数量、id 唯一、setAccessory 切换/清除/非法值、分享编解码与旧链接兼容 |

## 3. 独立复跑证据

### 3.1 单测（2027-01-02 22:30:47，交付总复跑）

```
cd apps/uniapp && ../../node_modules/.bin/vitest run --config tests/vitest.config.ts
Test Files  20 passed (20)
     Tests  334 passed (334)
```

### 3.2 动态探针实测（截图 `docs/acceptance/screens/round12/12-cockpit-*.png` 及同名 `.txt`）

| 分类 | 页面选项（`fitting-config` 实测） | 选中反映 |
|---|---|---|
| 车把 handlebar | 未装 / 紧凑弯把 / 气动弯把 | 选「紧凑弯把」后 `fitting-config` 显示「车把 紧凑弯把」 |
| 码表 computer | 未装 / 码表基础款 / GPS 专业码表 | 选「码表基础款」后显示「码表 码表基础款」 |
| 码表架 mount | 未装 / 前置延伸码表架 / 把立直装码表架 | 选「前置延伸码表架」后显示「码表架 前置延伸码表架」 |

同屏照片：`12-cockpit-handlebar.png`、`12-cockpit-computer.png`、`12-cockpit-mount.png`。选装后保存进车库（`SavedBuild`）并随分享链接 `hb/cp/mt` 编码，单测覆盖。

## 4. 边界与备注

- 目录数据为"工程示意"款式（规格明确为 P2 分类开放，未要求真实品牌型号参数级还原），未引入品牌名称。
- 3D 渲染侧按座舱状态显示/隐藏对应模型并摆在把横/把立位（`bikeScene.ts` `buildCockpit` 路径），动态截图与目检已见码表/车把装配效果。
- 旧分享链接（无 `hb/cp/mt`）解码后保持默认"未装"，不报错，符合"旧链接兼容"。
