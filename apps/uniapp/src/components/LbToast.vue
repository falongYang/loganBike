<template>
  <view
    class="lb-toast"
    :class="{ 'is-visible': toast.visible }"
    :data-tone="toast.tone"
    :aria-hidden="toast.visible ? 'false' : 'true'"
    role="status"
    aria-live="polite"
  >
    <text class="lb-toast-icon">{{ TONE_ICONS[toast.tone] }}</text>
    <text class="lb-toast-text">{{ toast.message }}</text>
  </view>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import { toastState } from './toast';
import type { ToastTone } from './toast';

const TONE_ICONS: Record<ToastTone, string> = {
  success: '✓',
  warning: '!',
  danger: '✕',
  info: 'i',
};

export default defineComponent({
  name: 'LbToast',
  setup() {
    return { toast: toastState, TONE_ICONS };
  },
});
</script>

<style scoped>
.lb-toast {
  position: fixed;
  left: 50%;
  bottom: 104px;
  z-index: 999;
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 82vw;
  padding: 10px 16px;
  background: var(--lb-glass);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  border: 1px solid var(--lb-line);
  border-left: 4px solid var(--lb-info);
  border-radius: 10px;
  box-shadow: var(--lb-e3);
  visibility: hidden;
  pointer-events: none;
  opacity: 0;
  transform: translateX(-50%) translateY(8px) scale(.98);
  transition:
    opacity 180ms var(--lb-ease-out),
    transform 180ms var(--lb-ease-out);
}

.lb-toast.is-visible {
  visibility: visible;
  opacity: 1;
  transform: translateX(-50%) translateY(0) scale(1);
}

.lb-toast[data-tone="success"] {
  border-left-color: var(--lb-success);
}

.lb-toast[data-tone="warning"] {
  border-left-color: var(--lb-warning);
}

.lb-toast[data-tone="danger"] {
  border-left-color: var(--lb-danger);
}

.lb-toast[data-tone="info"] {
  border-left-color: var(--lb-info);
}

.lb-toast-icon {
  flex: none;
  width: 18px;
  height: 18px;
  line-height: 18px;
  text-align: center;
  border-radius: 50%;
  font-size: 11px;
  font-weight: 700;
  color: var(--lb-info);
  background: rgba(255, 255, 255, .08);
}

.lb-toast[data-tone="success"] .lb-toast-icon {
  color: var(--lb-success);
}

.lb-toast[data-tone="warning"] .lb-toast-icon {
  color: var(--lb-warning);
}

.lb-toast[data-tone="danger"] .lb-toast-icon {
  color: var(--lb-danger);
}

.lb-toast[data-tone="info"] .lb-toast-icon {
  color: var(--lb-info);
}

.lb-toast-text {
  font-size: 13px;
  line-height: 1.4;
  color: var(--lb-text);
}
</style>
