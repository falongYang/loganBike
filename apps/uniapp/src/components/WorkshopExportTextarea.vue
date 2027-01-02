<script lang="ts">
import { defineComponent, h } from 'vue';

/**
 * 数据导出/导入/分享粘贴用的原生多行文本框（F-NEW-003 / F-NEW-009）。
 * 与 PaintTextField 一样用 render 函数直接创建原生 <textarea>，避免 uni-app 模板编译成 uni-textarea
 * 后拿不到稳定的原生 value/input 语义；data-testid 等 attrs 透传到根元素。
 */
export default defineComponent({
  name: 'WorkshopExportTextarea',
  inheritAttrs: false,
  props: {
    value: { type: String, default: '' },
    rows: { type: Number, default: 6 },
    readonly: { type: Boolean, default: false },
    placeholder: { type: String, default: '' }
  },
  emits: ['update:value'],
  setup(props, { emit, attrs }) {
    const read = (event: Event): string => (event.target as HTMLTextAreaElement).value;
    return () =>
      h('textarea', {
        ...attrs,
        class: ['workshop-textarea', attrs.class],
        value: props.value,
        rows: props.rows,
        readonly: props.readonly,
        placeholder: props.placeholder,
        autocomplete: 'off',
        spellcheck: 'false',
        onInput: (event: Event) => emit('update:value', read(event))
      });
  }
});
</script>

<style>
.workshop-textarea {
  display: block;
  width: 100%;
  min-height: 220rpx;
  max-height: 46vh;
  padding: 18rpx 20rpx;
  box-sizing: border-box;
  resize: vertical;
  background: var(--lb-surface-2);
  border: 2rpx solid var(--lb-line);
  border-radius: 12rpx;
  color: var(--lb-text);
  font-family: var(--lb-font-mono);
  font-size: 22rpx;
  line-height: 1.6;
  caret-color: var(--lb-text);
  outline: none;
  transition:
    border-color 180ms var(--lb-ease-out),
    background-color 180ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out);
}

.workshop-textarea::placeholder {
  color: var(--lb-text-2);
}

.workshop-textarea:hover {
  border-color: var(--lb-line-strong);
  background: var(--lb-surface-3);
}

.workshop-textarea:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  border-color: var(--lb-line-focus);
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.workshop-textarea:read-only {
  color: var(--lb-text-2);
  background: var(--lb-surface-1);
}
</style>
