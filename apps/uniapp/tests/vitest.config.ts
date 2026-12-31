import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// 仅用于 apps/uniapp 下的纯逻辑单测（F-NEW-001 / F-NEW-002）。
// 运行：cd apps/uniapp && ../../node_modules/.bin/vitest run --config tests/vitest.config.ts
export default defineConfig({
  root: fileURLToPath(new URL('..', import.meta.url)),
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node'
  }
});
