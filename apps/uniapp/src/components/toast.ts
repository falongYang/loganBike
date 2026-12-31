import { ref } from 'vue';

/** 语义四态：success / warning / danger / info（视觉打磨规范 §4.5） */
export type ToastTone = 'success' | 'warning' | 'danger' | 'info';

export interface ToastState {
  message: string;
  tone: ToastTone;
  visible: boolean;
}

/** 全局单例状态：任意页面调用 showToast，根组件 <LbToast /> 渲染 */
export const toastState = ref<ToastState>({ message: '', tone: 'info', visible: false });

let hideTimer: ReturnType<typeof setTimeout> | null = null;

const DEFAULT_DURATION = 2200;

export function showToast(message: string, tone: ToastTone = 'info', duration: number = DEFAULT_DURATION): void {
  if (hideTimer) {
    clearTimeout(hideTimer);
    hideTimer = null;
  }
  toastState.value = { message, tone, visible: true };
  hideTimer = setTimeout(() => {
    toastState.value = { ...toastState.value, visible: false };
    hideTimer = null;
  }, duration);
}
