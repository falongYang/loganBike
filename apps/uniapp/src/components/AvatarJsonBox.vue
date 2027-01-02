<script lang="ts">
import { defineComponent, h } from 'vue';

/**
 * 角色页 JSON 多行输入（导出 / 粘贴导入用）。
 * uni-app 模板里的 <textarea> 会被编译成 uni-textarea，无法稳定控制原生 readonly / spellcheck，
 * 因此沿用 PaintTextField 的做法，用 render 函数直接创建原生 <textarea>。
 */
export default defineComponent({
  name: 'AvatarJsonBox',
  inheritAttrs: false,
  props: {
    value: { type: String, default: '' },
    placeholder: { type: String, default: '' },
    readonly: { type: Boolean, default: false }
  },
  emits: ['update:value'],
  setup(props, { emit, attrs }) {
    return () =>
      h('textarea', {
        ...attrs,
        class: ['avatar-json-box', attrs.class],
        value: props.value,
        placeholder: props.placeholder,
        readonly: props.readonly ? 'readonly' : undefined,
        spellcheck: 'false',
        autocomplete: 'off',
        onInput: (event: Event) => emit('update:value', (event.target as HTMLTextAreaElement).value)
      });
  }
});
</script>

<style>
.avatar-json-box {
  display: block;
  width: 100%;
  min-height: 220rpx;
  padding: 20rpx;
  box-sizing: border-box;
  background: var(--lb-surface-2);
  border: 2rpx solid var(--lb-line);
  border-radius: 12rpx;
  color: var(--lb-text);
  font-family: var(--lb-font-mono);
  font-size: 24rpx;
  line-height: 1.5;
  resize: vertical;
  transition:
    border-color 180ms var(--lb-ease-out),
    background-color 180ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out);
}

.avatar-json-box::placeholder {
  color: var(--lb-text-2);
}

.avatar-json-box:hover {
  border-color: var(--lb-line-strong);
}

.avatar-json-box:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}
</style>
