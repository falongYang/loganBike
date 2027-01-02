<script lang="ts">
import { defineComponent, h } from 'vue';
import type { PropType } from 'vue';

/**
 * 原生文本输入（F-PAINT-004 / F-DATA-003）。
 * uni-app 模板里的 <input> 会编译成 uni-input，无法稳定拿到原生 type=text / maxlength /
 * autocomplete 语义，因此与 LbSlider 一样用 render 函数直接创建原生 <input>。
 */
export default defineComponent({
  name: 'PaintTextField',
  inheritAttrs: false,
  props: {
    value: { type: String, default: '' },
    invalid: { type: Boolean, default: false },
    maxlength: { type: Number, default: 64 },
    placeholder: { type: String, default: '' },
    autocomplete: { type: String as PropType<string>, default: 'off' },
    spellcheck: { type: Boolean, default: false }
  },
  emits: ['update:value', 'commit'],
  setup(props, { emit, attrs }) {
    const read = (event: Event): string => (event.target as HTMLInputElement).value;
    return () =>
      h('input', {
        ...attrs,
        class: ['paint-text-input', attrs.class, { 'is-invalid': props.invalid }],
        type: 'text',
        value: props.value,
        maxlength: props.maxlength,
        placeholder: props.placeholder,
        autocomplete: props.autocomplete,
        spellcheck: props.spellcheck ? 'true' : 'false',
        onInput: (event: Event) => emit('update:value', read(event)),
        onChange: (event: Event) => emit('commit', read(event)),
        onBlur: (event: Event) => emit('commit', read(event)),
        onKeydown: (event: KeyboardEvent) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            (event.target as HTMLInputElement).blur();
          }
        }
      });
  }
});
</script>

<style>
.paint-text-input {
  flex: 1;
  min-width: 0;
  height: 80rpx;
  padding: 0 20rpx;
  box-sizing: border-box;
  background: var(--lb-surface-2);
  border: 2rpx solid var(--lb-line);
  border-radius: 12rpx;
  color: var(--lb-text);
  font-family: var(--lb-font-mono);
  font-size: 26rpx;
  line-height: 1.4;
  caret-color: var(--lb-text);
  outline: none;
  transition:
    border-color 180ms var(--lb-ease-out),
    background-color 180ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out);
}

.paint-text-input::placeholder {
  color: var(--lb-text-2);
}

.paint-text-input:hover {
  border-color: var(--lb-line-strong);
  background: var(--lb-surface-3);
}

.paint-text-input:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  border-color: var(--lb-line-focus);
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.paint-text-input.is-invalid {
  border-color: var(--lb-danger);
  background: rgba(255, 98, 90, .08);
}

.paint-text-input.is-invalid:focus-visible {
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}
</style>
