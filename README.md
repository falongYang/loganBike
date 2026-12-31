# LOGAN CYCLING CLUB · 3D 装车工坊

一个面向公路车爱好者的可交互 3D 装车 / 涂装 / 改装 / 试骑网页应用。核心理念：**现实里舍不得买，游戏里使劲装**——把研究涂装、轮组、套件搭配的乐趣做进浏览器。

纯前端、零后端、零外部资源：所有 3D 模型由 Three.js 程序化生成，构建产物为**单文件 HTML**，双击即玩。

## 功能

| 视图 | 能力 |
| --- | --- |
| 装车工坊 | 6 车架 / 4 电变套件 / 19 轮组（前后独立）；重量·价格·五维属性实时联动；整车 / 分解 / 自动旋转 / 摄影 PNG；试转档位齿比演示；保存方案 |
| 涂装工坊 | 主色 / 中段 / 副色 / LOGO 四分区 + 24 色卡 + HEX 取色；纯色 / 冰裂 / 变色龙 × 亮光 / 珠光 / 金属 / 哑光；单 / 双 / 三拼 + 渐变 / 分色位置 / 分界线角度滑杆即时生效 |
| 赛道内改装 | 整套 / 换前轮 / 换后轮；轮组横滑卡带；五维试装差值；取消回滚 / 确认安装；晴日 / 黄昏 / 雨夜 |
| 骑行 HUD | 程序化道路 + 跟拍镜头试骑；速度表 / 踏频 / 功率 / 心率 / 能量 / 坡度 / 名次 / 计时 / 前后车破风；↑ 油门 ↓ 刹车 Space 摇车 C 换镜头 Esc 返回 |

方案通过 `localStorage` 本地保存 / 载入 / 删除，不上传任何数据。

## 快速开始

```bash
npm install        # 安装依赖
npm run dev        # 开发服务器 http://127.0.0.1:5178
npm run build      # 类型检查 + 构建单文件 dist/index.html
npm run preview    # 预览构建产物 http://127.0.0.1:4178
npm test           # 单元测试（Vitest）
npm run test:e2e   # 真实浏览器端到端（Playwright，需先 preview）
```

构建完成后直接双击 `dist/index.html` 即可离线运行。

高负载主机上 e2e 冷启动较慢时，可放宽超时：
`E2E_ACTION_TIMEOUT_MS=60000 E2E_NAV_TIMEOUT_MS=90000 E2E_TIMEOUT_MS=180000 npm run test:e2e`

## 技术栈

Vite 7 + TypeScript（strict）+ Three.js + Vitest + Playwright；`vite-plugin-singlefile` 产出单文件。

## 架构

单一 `BuildState` 驱动全部视图，数据汇总与 3D / UI 同步刷新：

| 模块 | 职责 |
| --- | --- |
| `src/types.ts` | 接口契约：BuildState / BuildSummary / BikeStore / BikeController / RideTelemetry |
| `src/catalog.ts` | 目录：6 车架（含 56 号几何）/ 19 轮组 / 4 套件 / 24 色 / 6 涂装预设 / 默认值 |
| `src/store.ts` | 状态、汇总计算、localStorage 持久化（node 环境内存退化） |
| `src/bikeScene.ts` | Three.js 程序化车辆 / 摄影棚 / 道路试骑 / 分区涂装材质 / 镜头 |
| `src/ui.ts` | 四视图 DOM、交互、HUD 覆盖层、保存方案、分享链接、骑行录制、toast |
| `src/share.ts` | 分享链接编解码（URL-safe base64，严格校验） |
| `src/styles.css` | 深黑摄影棚视觉、响应式、focus / reduced-motion |
| `src/main.ts` | 组装 store + bike + ui |

### 数据口径

- 重量 = 车架 + 套件 + 前轮 + 后轮（kg，保留 3 位小数）；价格 = 四项求和（¥）。
- 五维属性 = `clamp(车架[k] + 0.5×(前轮[k]−80) + 0.5×(后轮[k]−80) + 0.4×(套件[k]−80), 40, 100)`。
- 试装差值 = 当前属性 − 默认配置属性。

## 目录

```
src/            源码（7 模块）
tests/          catalog.test.ts / share.test.ts（单元）/ e2e.cjs（浏览器）
design/         ui-restoration.html 界面复原稿
dist/           单文件构建产物 index.html
legacy/         早期单文件版（含 HUD 原型），保留作参考
```

## 说明

- `legacy/` 为整合前的早期实现，其试骑 HUD 已移植进 V2 的「骑行 HUD」视图；保留仅供对照，不参与构建。
- 车架几何对比面板展示 6 款车架的 Stack / Reach / 头管角 / 座管角 / 轴距（56 号标称近似值）。
- 「分享链接」把整套 BuildState 编码进 URL `#b=` 片段；「骑行录制」在骑行结束时自动导出 30fps WebM。
- CI：`.github/workflows/ci.yml` 在 push/PR 时跑类型检查、单元测试、构建与 Playwright e2e。
- 品牌：LOGAN CYCLING CLUB。界面基线见 `design/ui-restoration.html`。
- 支持桌面与移动（390px 无横向溢出）；尊重 `prefers-reduced-motion`。

> AI生成
