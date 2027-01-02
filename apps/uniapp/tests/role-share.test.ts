import { describe, expect, it } from 'vitest';
import { DEFAULT_BUILD } from '../src/lib/catalog';
import { decodeBuildState, encodeBuildState, SHARE_HASH_PREFIX } from '../src/lib/share';
import type { BuildState } from '../src/lib/types';

function clone(state: BuildState): BuildState {
  return {
    ...state,
    paint: {
      ...state.paint,
      primary: state.paint.primary.toLowerCase(),
      secondary: state.paint.secondary.toLowerCase(),
      accent: state.paint.accent.toLowerCase(),
      logo: state.paint.logo.toLowerCase()
    }
  };
}

describe('share codec', () => {
  it('round-trips the default build through encode/decode', () => {
    const token = encodeBuildState(DEFAULT_BUILD);
    const decoded = decodeBuildState(token);
    expect(decoded).toEqual(clone(DEFAULT_BUILD));
  });

  it('round-trips a customized paint config', () => {
    const state: BuildState = {
      ...clone(DEFAULT_BUILD),
      frameId: 'logan-aethos',
      frontWheelId: 'roval-alpinist-clx-ii',
      rearWheelId: 'roval-rapide-c38',
      paint: {
        ...DEFAULT_BUILD.paint,
        primary: '#abcdef',
        secondary: '#123456',
        accent: '#000000',
        logo: '#ffffff',
        material: 'chameleon',
        finish: 'matte',
        splitMode: 'triple',
        gradient: 40,
        split1: 30,
        split2: 60,
        angle1: 12,
        angle2: -8
      }
    };
    expect(decodeBuildState(encodeBuildState(state))).toEqual(state);
  });

  it('produces url-safe tokens and matches the hash prefix convention', () => {
    const token = encodeBuildState(DEFAULT_BUILD);
    expect(token).not.toMatch(/[+/=]/);
    expect(SHARE_HASH_PREFIX).toBe('#b=');
    expect(decodeBuildState(token)).not.toBeNull();
  });

  it('rejects garbage, truncated and structurally invalid tokens', () => {
    expect(decodeBuildState('')).toBeNull();
    expect(decodeBuildState('not-a-token!!!')).toBeNull();
    expect(decodeBuildState('e30')).toBeNull(); // "{}"
    const token = encodeBuildState(DEFAULT_BUILD);
    expect(decodeBuildState(`${token.slice(0, token.length - 12)}AAAA`)).toBeNull();
  });

  it('rejects payloads with invalid paint fields', () => {
    const cases: Array<Record<string, unknown>> = [
      { f: 'x', g: 'y', wf: 'a', wr: 'b', p: { ...DEFAULT_BUILD.paint, finish: 'chrome' } },
      { f: 'x', g: 'y', wf: 'a', wr: 'b', p: { ...DEFAULT_BUILD.paint, primary: 'zzz' } },
      { f: 'x', g: 'y', wf: 'a', wr: 'b', p: { ...DEFAULT_BUILD.paint, gradient: 'high' } },
      { f: 'x', g: 'y', wf: 'a', wr: 'b', p: null },
      { f: 'x', g: 'y', wf: 'a', wr: 7, p: DEFAULT_BUILD.paint }
    ];
    for (const payload of cases) {
      const token = encodeBuildState(DEFAULT_BUILD);
      const b64 = btoa(JSON.stringify(payload)).replace(/\+/g, '-').replace(/\//g, '_');
      void token;
      expect(decodeBuildState(b64.replace(/=+$/, ''))).toBeNull();
    }
  });
});
