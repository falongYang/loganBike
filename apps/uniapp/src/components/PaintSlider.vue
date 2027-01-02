<script lang="ts">
import { defineComponent, h } from 'vue';

/**
 * 原生 range 滑杆（F-PAINT-005）。复用 App.vue 全局 .lb-slider 的 track / thumb 样式；
 * disabled 时同时挂 is-disabled 类、disabled 属性并拒绝 input 事件，确保不响应输入。
 */
export default defineComponent({
  name: 'PaintSlider',
  inheritAttrs: false,
  props: {
    modelValue: { type: Number, required: true },
    min: { type: Number, default: 0 },
    max: { type: Number, default: 100 },
    step: { type: Number, default: 1 },
    label: { type: String, default: '' },
    disabled: { type: Boolean, default: false },
    valueText: { type: String, default: '' }
  },
  emits: ['update:modelValue'],
  setup(props, { emit, attrs }) {
    return () => {
      const span = props.max - props.min || 1;
      const pct = Math.min(100, Math.max(0, ((props.modelValue - props.min) / span) * 100));
      return h('input', {
        ...attrs,
        class: ['lb-slider', 'paint-range', attrs.class, { 'is-disabled': props.disabled }],
        type: 'range',
        min: props.min,
        max: props.max,
        step: props.step,
        value: props.modelValue,
        disabled: props.disabled,
        'aria-label': props.label,
        'aria-disabled': props.disabled ? 'true' : 'false',
        'aria-valuetext': props.valueText || undefined,
        'data-disabled': props.disabled ? 'true' : 'false',
        style: { '--fill': `${pct.toFixed(1)}%` },
        onInput: (event: Event) => {
          if (props.disabled) return;
          const next = Number((event.target as HTMLInputElement).value);
          if (Number.isFinite(next)) emit('update:modelValue', next);
        }
      });
    };
  }
});
</script>

<style>
.paint-range {
  margin-top: 8rpx;
}

.paint-range.is-disabled {
  opacity: .4;
  cursor: not-allowed;
  pointer-events: none;
}

.paint-range.is-disabled::-webkit-slider-thumb {
  background: var(--lb-text-3);
}

.paint-range.is-disabled::-moz-range-thumb {
  background: var(--lb-text-3);
}
</style>
