<script lang="ts">
import { defineComponent, h } from 'vue';
import type { PropType } from 'vue';

export interface GarageSelectOption {
  value: string;
  label: string;
}

/**
 * 车库排序/车架筛选用的原生下拉（F-NEW-010）。
 * render 函数直接创建原生 <select>，value/change 语义稳定；data-testid/aria-label 经 attrs 透传。
 */
export default defineComponent({
  name: 'WorkshopGarageSelect',
  inheritAttrs: false,
  props: {
    value: { type: String, default: '' },
    options: { type: Array as PropType<GarageSelectOption[]>, default: () => [] }
  },
  emits: ['update:value'],
  setup(props, { emit, attrs }) {
    return () =>
      h(
        'select',
        {
          ...attrs,
          class: ['garage-select', attrs.class],
          value: props.value,
          onChange: (event: Event) => emit('update:value', (event.target as HTMLSelectElement).value)
        },
        props.options.map((option) =>
          h(
            'option',
            { key: option.value, value: option.value, selected: option.value === props.value },
            option.label
          )
        )
      );
  }
});
</script>

<style>
.garage-select {
  flex: 1;
  min-width: 0;
  height: 64rpx;
  padding: 0 16rpx;
  box-sizing: border-box;
  background: var(--lb-surface-2);
  border: 2rpx solid var(--lb-line);
  border-radius: 12rpx;
  color: var(--lb-text);
  font-family: var(--lb-font-body);
  font-size: 22rpx;
  line-height: 64rpx;
  outline: none;
  cursor: pointer;
  transition:
    border-color 180ms var(--lb-ease-out),
    background-color 180ms var(--lb-ease-out),
    box-shadow 120ms var(--lb-ease-out);
}

.garage-select option {
  background: #17171c;
  color: #f2f2f3;
}

.garage-select:hover {
  border-color: var(--lb-line-strong);
  background: var(--lb-surface-3);
}

.garage-select:active {
  transform: scale(.98);
  background: var(--lb-surface-4);
}

.garage-select:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  border-color: var(--lb-line-focus);
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}
</style>
