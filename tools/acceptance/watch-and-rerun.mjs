// 交付总 · 监视开发会话并自动复跑门禁（round2）
// 等待条件（任一）：git HEAD 变化（新提交）或 dev 会话本 turn 结束且 30s 内无新事件；超时 900s。
import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = '/Users/loganyang/teleagent/work/loganBike';
const SESSION = '/Users/loganyang/.dsh/sessions/--Users-loganyang-teleagent-work-loganBike--/session-d013f1d8-3d96-4fe2-9aca-77cf8d87714c/session.v4.jsonl.zstd';
const HEAD0 = execSync('git -C ' + ROOT + ' log --oneline -1').toString().trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => { console.log(new Date().toTimeString().slice(0, 8), ...a); };

function head() { return execSync('git -C ' + ROOT + ' log --oneline -1').toString().trim(); }
function sessionState() {
  try {
    const raw = execSync(`zstd -dc "${SESSION}" 2>/dev/null`, { maxBuffer: 64 * 1024 * 1024 }).toString();
    const lines = raw.split('\n').filter(Boolean);
    let turn = 0; let lastStart = 0; let lastEnd = 0; let lastEvt = 0;
    for (const l of lines.slice(-60)) {
      let o; try { o = JSON.parse(l); } catch { continue; }
      lastEvt = Math.max(lastEvt, o.time || 0);
      const d = o.data || {};
      const t = d.turn || d.turnId || 0;
      if (o.type === 'turn/start') { turn = t || turn; lastStart = o.time || 0; }
      if (o.type === 'turn/end' && (!t || t === turn)) { lastEnd = o.time || 0; }
    }
    return { lastStart, lastEnd, lastEvt, turn };
  } catch (e) { return { err: e.message }; }
}

const t0 = Date.now();
let reason = '';
while (Date.now() - t0 < 900_000) {
  await sleep(15_000);
  const h = head();
  if (h !== HEAD0) { reason = 'new commit: ' + h; break; }
  const s = sessionState();
  const idle = s.lastEnd >= s.lastStart && s.lastEnd > 0 && Date.now() - s.lastEvt > 30_000;
  if (idle) { reason = `session idle (turn ${s.turn} ended)`; break; }
}
log('watch stop reason:', reason || 'timeout');

const run = (cmd, args, timeout = 300_000) => {
  const r = spawnSync(cmd, args, { cwd: ROOT, timeout, encoding: 'utf8', env: { ...process.env, ROUND: process.env.ROUND || '2' } });
  return (r.stdout || '') + (r.stderr || '');
};
const GATE = process.env.GATE_OUT || 'gate-round2';
let out = run('node', ['tools/acceptance/run-all.mjs', '--out', GATE]);
log('=== ' + GATE + ' ===\n' + out.split('\n').filter((l) => /FAIL|PASS|判定|未通过|指纹|stable|UNKNOWN|tsc|阻断/.test(l)).slice(0, 40).join('\n'));
out = run('node', ['tools/acceptance/dynamic-round1.mjs'], 360_000);
log('=== dynamic-round1 ===\n' + out.split('\n').filter((l) => /结论|\| (W|P|F|H|R|U)/.test(l)).join('\n'));
