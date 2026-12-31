// 跨视图共享的骑行环境状态（F-FITTING-001 / F-HUD-004）：
// 天气为模块级状态，改装页切换后进入 HUD 延续同一天气。
import { ref } from 'vue';
import type { RideWeather } from './types';

export const WEATHERS: RideWeather[] = ['sunny', 'dusk', 'rain'];

export const WEATHER_LABELS: Record<RideWeather, string> = {
  sunny: '☀️ 晴日',
  dusk: '🌆 黄昏',
  rain: '🌧️ 雨夜'
};

// 天气基准侧风（m/s）：晴 2.1 / 黄昏 1.4 / 雨夜 3.8（F-FITTING-001 口径）
export const WEATHER_BASE_WIND: Record<RideWeather, number> = {
  sunny: 2.1,
  dusk: 1.4,
  rain: 3.8
};

export const rideWeather = ref<RideWeather>('sunny');

export function setRideWeather(weather: RideWeather): void {
  rideWeather.value = weather;
}
