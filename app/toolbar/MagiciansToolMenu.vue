<script setup lang="ts">
/**
 * A menu button of a toolbar, which shows its value alone. Its name is in its accessible name. It is
 * as wide as the value, between a usual width and a cap, so a new value moves the controls after it
 * little. Where the bar is narrow it shrinks, and cuts the value. Its tooltip then gives the whole.
 * With a `reason` it is `aria-disabled`: it stays in the tab order, a click opens nothing, and the
 * reason is its tooltip and its description. An item with a `swatch` has a dot of that colour before
 * its label. Every other attribute goes to the button.
 */
import UButton from '@nuxt/ui/components/Button.vue';
import type { DropdownMenuItem, DropdownMenuProps } from '@nuxt/ui';
import MagiciansDropdownMenu from '../menus/MagiciansDropdownMenu.vue';
import MagiciansSwatch from '../swatch/MagiciansSwatch.vue';
import { TOOL_MENU_LEAST } from './tool-look.ts';

defineOptions({ inheritAttrs: false });
const {
  content = undefined,
  reason = undefined,
  least = TOOL_MENU_LEAST,
  short = false,
} = defineProps<{
  /** What it chooses, for its accessible name. */
  name: string;
  /** The choice in use, or that there is none. */
  value: string;
  /** What a choice does, as its tooltip, with the whole value. */
  says: string;
  items: DropdownMenuItem[] | DropdownMenuItem[][];
  content?: DropdownMenuProps['content'];
  /** Why the person can't use it now, if they can't. */
  reason?: string | undefined;
  /** Its least width, in rem, or as a length of CSS. */
  least?: number | string;
  /**
   * Whether it has no usual width. It is then as wide as its value, and in a narrow bar it shares the
   * room evenly with the others like it, each no wider than its value.
   */
  short?: boolean;
}>();
const open = defineModel<boolean>('open', { default: false });
</script>

<template>
  <span
    class="flex flex-col"
    :class="short ? 'max-w-max flex-1' : 'max-w-64 before:w-40 before:max-w-full'"
    :style="{ minWidth: typeof least === 'number' ? `${least}rem` : least }"
  >
    <MagiciansDropdownMenu
      :open="open && reason === undefined"
      :content="{ align: 'start', ...content }"
      :items="items"
      @update:open="open = $event && reason === undefined"
    >
      <template #item-leading="{ item }">
        <MagiciansSwatch v-if="item.swatch" class="self-center" :colour="item.swatch" />
      </template>
      <template #item-label="{ item }">
        <span :aria-disabled="item['aria-disabled']" :title="item.title">{{ item.label }}</span>
      </template>
      <UButton
        v-bind="$attrs"
        :aria-description="reason"
        :aria-disabled="reason === undefined ? undefined : 'true'"
        :aria-label="`${name}, ${value}`"
        :label="value"
        :title="reason ?? says"
        class="w-full min-w-0 justify-between"
        color="neutral"
        size="xs"
        trailing-icon="i-lucide-chevron-down"
        variant="outline"
      />
    </MagiciansDropdownMenu>
  </span>
</template>
