<script lang="ts">
import { defineComponent, h } from 'vue';

/**
 * 原生日历取色器（F-PAINT-003/004）：input[type=color]，input 事件合法即写入。
 */
export default defineComponent({
  name: 'PaintColorField',
  inheritAttrs: false,
  props: {
    value: { type: String, default: '#000000' }
  },
  emits: ['update:value'],
  setup(props, { emit, attrs }) {
    const read = (event: Event): string => (event.target as HTMLInputElement).value;
    return () =>
      h('input', {
        ...attrs,
        class: ['paint-color-input', attrs.class],
        type: 'color',
        value: props.value,
        onInput: (event: Event) => emit('update:value', read(event)),
        onChange: (event: Event) => emit('update:value', read(event))
      });
  }
});
</script>

<style>
.paint-color-input {
  width: 44px;
  height: 44px;
  padding: 2px;
  box-sizing: border-box;
  background: var(--lb-surface-3);
  border: 2rpx solid var(--lb-line);
  border-radius: 12rpx;
  cursor: pointer;
  transition:
    border-color 180ms var(--lb-ease-out),
    background-color 180ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out);
}

.paint-color-input:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
}

.paint-color-input:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}
</style>
