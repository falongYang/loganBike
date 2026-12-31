<script lang="ts">
import { defineComponent, h } from 'vue';

/**
 * 连续值滑块（视觉打磨规范 §4.7）。
 * uni-app H5 模板里的 <input> 会被编译成 uni-input 组件，无法渲染原生 range；
 * 因此此处用 render 函数直接创建原生 <input type="range">，track / thumb 由 App.vue 的
 * 全局 .lb-slider 样式（-webkit-* 与 -moz-*）统一三端外观。
 */
export default defineComponent({
  name: 'LbSlider',
  props: {
    modelValue: { type: Number, required: true },
    min: { type: Number, default: 0 },
    max: { type: Number, default: 100 },
    step: { type: Number, default: 1 },
    label: { type: String, default: '' },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    return () => {
      const span = props.max - props.min || 1;
      const pct = Math.min(100, Math.max(0, ((props.modelValue - props.min) / span) * 100));
      return h('input', {
        class: 'lb-slider',
        type: 'range',
        min: props.min,
        max: props.max,
        step: props.step,
        value: props.modelValue,
        'aria-label': props.label,
        style: { '--fill': `${pct.toFixed(1)}%` },
        onInput: (event: Event) => {
          const target = event.target as HTMLInputElement;
          const next = Number(target.value);
          if (Number.isFinite(next)) emit('update:modelValue', next);
        },
      });
    };
  },
});
</script>
