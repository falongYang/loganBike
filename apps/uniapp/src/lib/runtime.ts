// 跨页面共享的运行时：store 单例保证装配状态在四个视图间一致；
// Three.js 控制器按页面生命周期各自创建（每个页面独立 canvas）。
import { createStore } from './store';
import { createBikeScene } from './bikeScene';
import type { BikeStore } from './types';

export const appStore: BikeStore = createStore();

export { createBikeScene };
