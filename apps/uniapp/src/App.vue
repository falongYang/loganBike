<script setup lang="ts">
import { onLaunch } from '@dcloudio/uni-app';
import { appStore } from './lib/runtime';
import { SHARE_HASH_PREFIX, decodeBuildState } from './lib/share';

// F-DATA-002：URL hash 进页自动还原（#b=<token>）
onLaunch(() => {
  // 应用启动：store 为懒加载单例，首次页面挂载时创建。
  window.setTimeout(() => {
    const hash = window.location.hash || '';
    if (!hash.startsWith(SHARE_HASH_PREFIX)) return;
    const restored = decodeBuildState(hash.slice(SHARE_HASH_PREFIX.length));
    if (!restored) {
      uni.showToast({ title: '分享链接格式无效，已忽略', icon: 'none' });
      return;
    }
    appStore.setFrame(restored.frameId);
    appStore.setWheel('front', restored.frontWheelId);
    appStore.setWheel('rear', restored.rearWheelId);
    appStore.setGroupSet(restored.groupsetId);
    appStore.setPaint({ ...restored.paint });
    uni.showToast({ title: '已载入朋友分享的装车方案', icon: 'none' });
  }, 300);
});
</script>

<style>
/* ── 视觉打磨 token（docs/spec/视觉打磨规范.md §二）── */
:root {
  /* 底色与表面（Surface Ladder：0 底 → 4 最高） */
  --lb-bg: #101014;
  --lb-surface-0: #060608;
  --lb-surface-1: #101014;
  --lb-surface-2: #17171c;
  --lb-surface-3: rgba(255, 255, 255, .05);
  --lb-surface-4: rgba(255, 255, 255, .10);
  --lb-glass: rgba(8, 10, 12, .62);
  --lb-glass-blur: 8px;

  /* 描边 */
  --lb-line: rgba(255, 255, 255, .10);
  --lb-line-strong: rgba(255, 255, 255, .22);
  --lb-line-focus: rgba(255, 255, 255, .5);

  /* 文本 */
  --lb-text: #f2f2f3;
  --lb-text-2: rgba(255, 255, 255, .72);
  --lb-text-3: rgba(255, 255, 255, .5);
  --lb-text-4: rgba(255, 255, 255, .34);

  /* 品牌与语义 */
  --lb-brand: #e0342b;
  --lb-brand-hover: rgb(238, 68, 58);
  --lb-brand-deep: #9f211b;
  --lb-success: #48cf7b;
  --lb-warning: #e9b44c;
  --lb-danger: rgb(255, 98, 90);
  --lb-info: rgb(143, 184, 232);

  /* 选中反转底 */
  --lb-selected-bg: #ececef;
  --lb-selected-text: #09090b;

  /* 3D 场景联动色 */
  --lb-scene-sunny: #a8c4d6;
  --lb-scene-dusk: #37264a;
  --lb-scene-rain: #5d6b74;

  /* 字体 */
  --lb-font-display: "Arial Narrow", Arial, sans-serif;
  --lb-font-body: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  --lb-font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;

  --lb-fs-hero: clamp(25px, 2.5vw, 36px);
  --lb-fs-h1: clamp(22px, 2vw, 30px);
  --lb-fs-h2: 24px;
  --lb-fs-h3: 17px;
  --lb-fs-body: 12px;
  --lb-fs-body-lg: 13px;
  --lb-fs-label: 11px;
  --lb-fs-micro: 10px;
  --lb-fs-mono-data: 12px;

  --lh-tight: 1;
  --lh-snug: 1.25;
  --lh-normal: 1.5;
  --lb-fw-black: 900;
  --lb-fw-bold: 700;
  --lb-fw-medium: 500;

  --lb-eyebrow: 700 10px/1.3 var(--lb-font-mono);
  --lb-ls-eyebrow: .16em;

  /* 间距 4px 节奏 */
  --lb-sp-1: 4px;
  --lb-sp-2: 8px;
  --lb-sp-3: 12px;
  --lb-sp-4: 16px;
  --lb-sp-5: 20px;
  --lb-sp-6: 24px;

  /* 圆角五档（规则值；样式声明处使用字面量档位，静态门禁不解析 var()） */
  --lb-r-xs: 4px;
  --lb-r-sm: 6px;
  --lb-r-md: 8px;
  --lb-r-lg: 10px;
  --lb-r-xl: 14px;
  --lb-r-full: 999px;

  /* 阴影与发光（elevation 四档） */
  --lb-e1: 0 2px 8px rgba(0, 0, 0, .28);
  --lb-e2: 0 8px 24px rgba(0, 0, 0, .35);
  --lb-e3: 0 14px 44px rgba(0, 0, 0, .45);
  --lb-e4: 0 22px 70px rgba(0, 0, 0, .28);
  --lb-glow-brand: 0 8px 24px rgba(224, 52, 43, .18);
  --lb-glow-focus: 0 0 0 5px rgba(224, 52, 43, .45);
  --lb-text-shadow-hud: 0 2px 6px rgba(0, 0, 0, .45);

  /* 动效时长与缓动 */
  --lb-dur-fast: 120ms;
  --lb-dur-base: 180ms;
  --lb-dur-slow: 300ms;
  --lb-dur-emit: 500ms;
  --lb-ease-out: cubic-bezier(.22, .61, .36, 1);
  --lb-ease-in-out: cubic-bezier(.4, 0, .2, 1);
  --lb-ease-spring: cubic-bezier(.34, 1.56, .64, 1);
}

page {
  background-color: var(--lb-bg);
  color: var(--lb-text);
  font-family: var(--lb-font-body);
}

.uni-page-body {
  background-color: var(--lb-bg);
  color: var(--lb-text);
}

view {
  box-sizing: border-box;
}

/* 交付总 D1 热修（动态验收 round1/2 U2）：uni-app H5 的 uni-scroll-view 默认 content-box，
   .panel 的 width:100% + padding 会把面板撑到 390+24rpx=415px，移动端右侧被裁切。
   全局统一 border-box，页面内 .panel 无需逐个改。 */
uni-scroll-view {
  box-sizing: border-box;
}

/* ── 交互统一：过渡 / 按压反馈（C9）── */
uni-button,
.seg-item,
.preset-chip,
.swatch,
.option,
.fit-card,
.nav-btn,
.action-btn,
.act-btn,
.garage-btn,
.ctrl-btn {
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    color 180ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out);
}

uni-button:active,
.seg-item:active,
.preset-chip:active,
.swatch:active,
.option:active,
.fit-card:active,
.nav-btn:active,
.action-btn:active,
.act-btn:active,
.garage-btn:active,
.ctrl-btn:active {
  transform: translateY(1px);
}

/* ── 键盘可达性：focus-visible 白 outline + 红 glow（D2）── */
:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

/* ── 滑块（C8）：原生 range 自定义 track / thumb，Chrome/Safari/Firefox 三端一致 ── */
.lb-slider {
  -webkit-appearance: none;
  appearance: none;
  display: block;
  width: 100%;
  height: 20px;
  margin: 0;
  padding: 0;
  background: transparent;
  outline: none;
  cursor: pointer;
}

.lb-slider::-webkit-slider-runnable-track {
  height: 4px;
  border-radius: 4px;
  background: linear-gradient(
    90deg,
    var(--lb-brand) 0%,
    var(--lb-warning) var(--fill, 50%),
    rgba(255, 255, 255, .12) var(--fill, 50%)
  );
}

.lb-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 14px;
  height: 14px;
  margin-top: -5px;
  border-radius: 50%;
  border: none;
  background: #ffffff;
  box-shadow: var(--lb-e1);
  transition: transform 120ms var(--lb-ease-out);
}

.lb-slider::-webkit-slider-thumb:hover {
  transform: scale(1.15);
}

.lb-slider::-moz-range-track {
  height: 4px;
  border-radius: 4px;
  background: rgba(255, 255, 255, .12);
}

.lb-slider::-moz-range-progress {
  height: 4px;
  border-radius: 4px;
  background: linear-gradient(90deg, var(--lb-brand), var(--lb-warning));
}

.lb-slider::-moz-range-thumb {
  width: 14px;
  height: 14px;
  border: none;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: var(--lb-e1);
  transition: transform 120ms var(--lb-ease-out);
}

.lb-slider::-moz-range-thumb:hover {
  transform: scale(1.15);
}

.lb-slider:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

/* ── reduced-motion 降级（D1）：关闭过渡/动画，取消位移反馈 ── */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    transition-property: none !important;
    animation-name: none !important;
    scroll-behavior: auto !important;
  }

  .swatch:hover,
  .preset-chip:hover,
  .option:hover,
  .fit-card:hover,
  .seg-item:hover,
  .act-btn:hover,
  .action-btn:hover,
  .nav-btn:hover,
  .garage-btn:hover,
  .ctrl-btn:hover,
  .lb-slider::-webkit-slider-thumb:hover,
  .lb-slider::-moz-range-thumb:hover {
    transform: none !important;
  }
}
</style>
