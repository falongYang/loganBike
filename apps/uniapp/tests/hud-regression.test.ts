import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const hudVue = readFileSync(fileURLToPath(new URL('../src/pages/hud/hud.vue', import.meta.url)), 'utf8');
const compareVue = readFileSync(
  fileURLToPath(new URL('../src/components/HudRideCompare.vue', import.meta.url)),
  'utf8'
);

describe('HUD 现状 F-HUD-001..006 不回退（源码契约断言）', () => {
  it('试骑开关：仍调用 bike.setRideMode(true/false)，文案 开始试骑 / 结束试骑', () => {
    expect(hudVue).toContain('bike.setRideMode(true)');
    expect(hudVue).toContain('bike.setRideMode(false)');
    expect(hudVue).toContain("'▶ 开始试骑'");
    expect(hudVue).toContain("'■ 结束试骑'");
    expect(hudVue).toContain('data-testid="hud-toggle"');
  });

  it('onShow→activate(onShow) 与 onHide→deactivate 仍注册', () => {
    expect(hudVue).toMatch(/onShow\(\(\) => \{\s*activate\(\);\s*\}\)/);
    expect(hudVue).toMatch(/onHide\(\(\) => \{\s*deactivate\(\);\s*\}\)/);
  });

  it('键盘控制：ArrowUp / ArrowDown / Space / KeyC / Escape 齐备', () => {
    for (const code of ['ArrowUp', 'ArrowDown', 'Space', 'KeyC', 'Escape']) {
      expect(hudVue).toContain(`case '${code}':`);
    }
  });

  it('遥测卡与环境卡 testid 齐备', () => {
    for (const id of [
      'hud-telemetry',
      'hud-speed',
      'hud-cadence',
      'hud-hr',
      'hud-power',
      'hud-weather-text',
      'hud-clock',
      'hud-wind'
    ]) {
      expect(hudVue).toContain(`data-testid="${id}"`);
    }
  });

  it('相机三态 跟拍→前方→第一人称 通过 bike.setRideCameraMode 循环（AC-S.4 最小适配）', () => {
    expect(hudVue).toContain('nextRideCameraMode(cameraMode.value)');
    expect(hudVue).toContain('bike.setRideCameraMode?.(next)');
    expect(hudVue).toContain("follow: '跟拍'");
    expect(hudVue).toContain("front: '前方'");
    expect(hudVue).toContain("firstPerson: '第一人称'");
    expect(hudVue).toContain('data-testid="hud-camera"');
    expect(hudVue).toContain(':data-camera-mode="cameraMode"');
    expect(hudVue).toMatch(/case 'KeyC':\s*cycleCamera\(\);/);
  });

  it('录制按钮与 MediaRecorder 逻辑仍在', () => {
    expect(hudVue).toContain('data-testid="hud-record"');
    expect(hudVue).toContain('new MediaRecorder(');
    expect(hudVue).toContain('stopRecording()');
  });

  it('stub 注释与 LbToast 仍保留', () => {
    expect(hudVue).toContain('<LbToast />');
    expect(hudVue).toContain('showToast(');
  });
});

describe('HUD 增量 F-NEW-004/006/012 界面契约', () => {
  it('F-NEW-012 成就条使用 aria-live 且不阻塞（pointer-events: none）', () => {
    expect(hudVue).toContain('data-testid="hud-achievement"');
    expect(hudVue).toContain('aria-live="polite"');
    expect(hudVue).toContain('role="status"');
    expect(hudVue).toMatch(/\.achievement\s*\{[^}]*pointer-events:\s*none/s);
  });

  it('F-NEW-012 成就判定接入遥测循环并写入成绩', () => {
    expect(hudVue).toContain('evaluateAchievements(telemetry.value, unlockedAchievements.value)');
    expect(hudVue).toContain('achievements: unlockedAchievements.value');
  });

  it('F-NEW-006 侧风/湿滑提示容器与天气切换按钮存在', () => {
    expect(hudVue).toContain('data-testid="hud-wind-alert"');
    expect(hudVue).toContain('data-testid="hud-wet-alert"');
    expect(hudVue).toContain('data-testid="hud-weather-switch"');
    expect(hudVue).toContain('hud-weather-${w}');
    expect(hudVue).toContain('bike.setRideWeather');
    expect(hudVue).toContain('evaluateWeatherAlerts(');
    expect(hudVue).toContain('role="alert"');
  });

  it('F-NEW-004 结束试骑/离开 HUD 时生成并持久化成绩，挂载对比组件', () => {
    expect(hudVue).toContain('recordRideResult()');
    expect(hudVue).toContain('persistRideResults(next)');
    expect(hudVue).toContain('<HudRideCompare');
    expect(hudVue).toContain('@toggle="toggleCompare"');
  });

  it('HudRideCompare testid 清单完整（列表/空态/对比表/图表/配置提示）', () => {
    for (const id of [
      'hud-result-panel',
      'hud-rides-count',
      'hud-rides-empty',
      'hud-rides-list',
      'hud-ride-item',
      'hud-ride-select',
      'hud-ride-achievements',
      'hud-ride-compare',
      'hud-compare-empty',
      'hud-compare-config-note',
      'hud-compare-table',
      'hud-compare-series-name',
      'hud-compare-row',
      'hud-compare-value',
      'hud-compare-delta',
      'hud-compare-chart',
      'hud-compare-bar',
      'hud-compare-explain'
    ]) {
      expect(compareVue).toContain(`data-testid="${id}"`);
    }
  });

  it('HudRideCompare：最多 3 条限制、空态、纯 CSS 条形图与可点按钮反馈', () => {
    expect(hudVue).toContain('selectedRideKeys.value.length >= 3');
    expect(compareVue).toContain('至少选择 2 条成绩开始对比');
    expect(compareVue).toContain('width: barWidth(cell)');
    expect(compareVue).not.toContain('echarts');
    expect(compareVue).not.toContain('chart.js');
    expect(compareVue).toMatch(/\.hud-act:active\s*\{/);
    expect(compareVue).toMatch(/\.hud-act:focus-visible\s*\{/);
    expect(hudVue).toMatch(/\.hud-act:active\s*\{/);
    expect(hudVue).toMatch(/\.hud-act:focus-visible\s*\{/);
  });
});

describe('视觉硬规则静态扫描（新增样式片段）', () => {
  const styleBlocks = [...hudVue.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1])
    .concat([...compareVue.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]));

  it('无禁用散点色', () => {
    for (const css of styleBlocks) {
      expect(css).not.toMatch(/#ee443a|#ff625a|#ff756e|#8fb8e8/i);
    }
  });

  it('font-size 均 ≥20rpx 或 10px', () => {
    const allowedPx = 10;
    for (const css of styleBlocks) {
      for (const m of css.matchAll(/font-size\s*:\s*([\d.]+)\s*(rpx|px)/g)) {
        const value = Number(m[1]);
        if (m[2] === 'rpx') expect(value).toBeGreaterThanOrEqual(20);
        else expect(value).toBeGreaterThanOrEqual(allowedPx);
      }
    }
  });

  it('border-radius 仅白名单档位', () => {
    const allowedRpx = new Set([8, 12, 16, 20, 28, 32, 999]);
    for (const css of styleBlocks) {
      for (const m of css.matchAll(/border-radius\s*:\s*([^;]+);/g)) {
        const raw = m[1].trim();
        if (raw === '50%') continue;
        const hit = raw.match(/^([\d.]+)\s*(rpx|px)$/);
        expect(hit, `unexpected border-radius: ${raw}`).not.toBeNull();
        if (hit?.[2] === 'rpx') expect(allowedRpx.has(Number(hit[1]))).toBe(true);
        else expect([4, 6, 8, 10, 14]).toContain(Number(hit?.[1]));
      }
    }
  });

  it('box-shadow 均包含 var(--lb-e1..e4)', () => {
    for (const css of styleBlocks) {
      for (const m of css.matchAll(/box-shadow\s*:\s*([^;]+);/g)) {
        expect(m[1]).toMatch(/var\(--lb-e[1-4]\)/);
      }
    }
  });

  it('transition/animation 时长仅 120/180/300/500ms 且缓动 var(--lb-ease-out)', () => {
    const allowed = new Set([120, 180, 300, 500]);
    for (const css of styleBlocks) {
      for (const m of css.matchAll(/(?:transition|animation)\s*:\s*([^;]+);/g)) {
        const decl = m[1];
        const times = [...decl.matchAll(/(\d+)(?:ms|s)\b/g)];
        expect(times.length, `no duration in "${decl}"`).toBeGreaterThan(0);
        for (const t of times) {
          expect(allowed.has(Number(t[1])), `bad duration in "${decl}"`).toBe(true);
        }
        if (decl.includes('var(--lb-ease-out)') === false) {
          // 仅允许无 timing-function 的纯时长写法或必须带 ease-out
          expect(decl).toMatch(/var\(--lb-ease-out\)/);
        }
      }
    }
  });
});
