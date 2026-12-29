<script setup lang="ts" generic="Value extends string">
/**
 * The system's own radios, in the theme, under a legend that names what they choose. Each choice's
 * tooltip is on its label. A card's description shows at most three lines, at any zoom, with an
 * ellipsis where it stops: the whole of it is its tooltip, and a screen reader reads its choice out
 * with all of it. While the person can't choose them, each is dimmed and `aria-disabled`, so it
 * stays in reach of the keyboard and its tooltip says why, and a pick leaves the choice as it was.
 * One choice can be off on its own, with its own `reason`. Every attribute that it gets goes to
 * the `<fieldset>`.
 */
import { TICK_BOXES, TICK_LABEL_LOOK, TICK_LOOK, TICK_SIZES } from './native-look.ts';
import { useId, useTemplateRef } from 'vue';

const props = withDefaults(
  defineProps<{
    items: readonly {
      label: string;
      value: Value;
      /** What a pick of it does, as its tooltip. A card's description can say it instead. */
      says?: string;
      description?: string;
      /** Why the person can't choose this one now, if they can't. */
      reason?: string;
    }[];
    legend: string;
    /** Whether only a screen reader reads the legend, as what is around the radios names them. */
    legendHidden?: boolean;
    /** Whether each choice is a card on a line of its own, with its description. */
    cards?: boolean;
    size?: keyof typeof TICK_SIZES;
    /** Why the person can choose none now, if they can't. */
    reason?: string | undefined;
  }>(),
  { legendHidden: false, cards: false, size: 'md', reason: undefined },
);
const model = defineModel<Value>();
const name = useId();

const radios = useTemplateRef<HTMLInputElement[]>('radios');
/** Takes a choice, or while the person can choose none, shows the one there was again. */
function chose(value: Value) {
  if (props.reason === undefined) {
    model.value = value;
    return;
  }
  for (const radio of radios.value!) {
    radio.checked = radio.value === model.value;
  }
}
</script>

<template>
  <fieldset :class="cards ? 'flex flex-col gap-1' : 'flex flex-wrap gap-x-4 gap-y-1'">
    <legend :class="legendHidden ? 'sr-only' : 'mb-1 text-sm font-medium'">{{ legend }}</legend>
    <label
      v-for="item in items"
      :key="item.value"
      :class="[
        TICK_LABEL_LOOK,
        TICK_SIZES[size],
        cards && 'items-start rounded-lg border border-accented p-2 has-checked:border-primary',
      ]"
    >
      <input
        ref="radios"
        :aria-disabled="reason === undefined ? undefined : 'true'"
        :checked="item.value === model"
        :class="[TICK_LOOK, TICK_BOXES[size], cards && 'mt-0.5']"
        :disabled="reason === undefined && item.reason !== undefined"
        :aria-description="reason ?? item.reason"
        :name="name"
        :value="item.value"
        type="radio"
        @change="chose(item.value)"
      />
      <span
        :class="(reason ?? item.reason) !== undefined && 'text-dimmed'"
        :title="reason ?? item.reason ?? item.says"
      >
        <span class="font-medium">{{ item.label }}</span>
        <span
          v-if="item.description !== undefined"
          class="line-clamp-3 whitespace-pre-line text-muted"
          data-testid="description"
          :title="item.description"
          >{{ item.description }}</span
        >
      </span>
    </label>
  </fieldset>
</template>
