# 交付总 · 动态验收 round1（独立探针）

- 时点：2026-12-31T19:13:58.684Z ｜ 目标：http://127.0.0.1:5179（uni-app dev server，移动端 390×844@2x）
- 结论：17/21 条通过，4 条未通过
- 口径：本套断言为交付总独立编写，不等于规格全部验收项；presence（静态门禁）≠ 行为通过，本表仅覆盖本轮实际执行到的路径。

| ID | 检查项 | 结果 | 证据 |
| --- | --- | --- | --- |
| W1 | 装车页：6 车架 + 几何表 6 行 + 3D canvas | PASS | frames=6, geoRows=6, canvas=1 |
| W2 | 切车架 AETHOS → 重量 4.54 kg / 几何当前行 AETHOS 565 | PASS | weight4.54=true; geo=AETHOS 565 398 73.5° 74.3° 1008 |
| W3 | 保存车库 → 本地车库记录 +1、garage-item 出现 | PASS | builds=1, items=1 |
| W4 | F-DATA-002 分享链接 → 复制含 #b= 的链接 + 提示 | PASS | clipboard=http://127.0.0.1:5179/#b=eyJ2IjoxLCJmIjoibG9nYW4tYWV0aG9zIiw \| toast= |
| P1 | 涂装页：24 色卡 + 6 预设 | PASS | swatches=24, presets=6 |
| P2 | 涂装：点色卡 LOGAN 红 → 当前主色切换 | PASS | before=#E9E7E2 after=LOGAN 红 |
| P3 | 涂装：点预设「变色龙」→ 主色切换 | PASS | after2=#1F3D2B |
| P4 | 涂装：规格要求三页签（主色/副色/点缀）与分区、色值编辑 | FAIL | 页面仅有「主色」单一区 |
| F2 | F-FITTING-004 试装差值面板：选择配件后出现差值行 | PASS | delta-row=7；当前配置车架=LOGAN ROUBAIX |
| F3 | F-FITTING-005 取消试装 → 配置回滚到基线 | PASS | baseline=LOGAN AETHOS afterCancel=LOGAN AETHOS |
| F6 | 试装分类「轮组」→ 卡带切换为轮组 | PASS | items=19 |
| F4 | F-FITTING-005 确认安装 → 反馈提示 | PASS | 安装已确认，当前配置已保留 |
| F5 | F-NEW-011 车把/码表/码表架分类开放（P2） | FAIL | 页面显示「车把 · 后续开放 / 码表 · 后续开放 / 码表架 · 后续开放」占位 |
| H1 | F-HUD-001 开始/结束试骑切换 | PASS | before=■ 结束试骑 after=▶ 开始试骑 |
| H2 | F-HUD-002 ↑ 加速 → 速度 > 0 | PASS | hud-speed=11.5 |
| H3 | F-HUD-005 录制骑行 → 录制中状态 | PASS | btn=■ 停止录制 |
| H4 | AC-S.4 / 视角：相机可循环（含第一人称） | FAIL | cams=["🎥 相机 侧拍","🎥 相机 跟拍","🎥 相机 侧拍"] |
| R1 | 角色形象系统 P0（捏人编辑器/预设/AvatarStore） | FAIL | 角色页为占位页（文案：开发中·角色系统开发中·功能占位） |
| U2 | 移动端 390px 无横向溢出（内容不被裁切） | PASS | vw=390 docScrollW=390 panel渲染宽=390 panel css width=390px padding=12.48px |
| U2b | 根因定位：scroll-view.panel 的 box-sizing | PASS | uni-scroll-view.panel box-sizing=border-box（width 390 + padding 24rpx → 渲染 415） |
| U1 | 全程无 pageerror / console error | PASS | none |
