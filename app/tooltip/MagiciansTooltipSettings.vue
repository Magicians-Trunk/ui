<script setup lang="ts" generic="Area extends string">
/**
 * Settings' rows for an app's tooltip groups. For each area, they say whether its tooltips show
 * and, while they do not, whether its icons' tooltips go too. A disabled control's reason, an
 * icon's tooltip and one that explains a term show whatever the person chooses here. The exception
 * is an icon's tooltip in an area that is off and set to hide its icons' tooltips too. While an
 * area's tooltips show, one more switch says whether its menu items that open a submenu show theirs.
 * A switch that has no effect now keeps its value, and is disabled with its reason. The rows
 * show what they get, and tell of each change as the groups' new choices.
 */
import type { TooltipGroupChoice } from './useTooltip.ts';
import MagiciansNativeCheckbox from '../native-controls/MagiciansNativeCheckbox.vue';

/**
 * `areas` names each area whose tooltips a person can turn off, and where it is in the window.
 * `titled` keeps the heading for a screen reader only, where the page around it shows the name.
 */
const props = defineProps<{
  areas: readonly { label: string; value: Area; where: string }[];
  modelValue: Record<Area, TooltipGroupChoice>;
  titled?: boolean;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: Record<Area, TooltipGroupChoice>] }>();

function turned(area: Area, part: Partial<TooltipGroupChoice>) {
  const choice = { ...props.modelValue[area], ...part };
  emit('update:modelValue', { ...props.modelValue, [area]: choice });
}
</script>

<template>
  <fieldset class="flex flex-col gap-3" data-testid="tooltips">
    <legend :class="titled ? 'sr-only' : 'text-sm font-medium'">Tooltips</legend>
    <div v-for="area in areas" :key="area.value" class="flex flex-col gap-1">
      <MagiciansNativeCheckbox
        :data-testid="`tooltips-${area.value}`"
        :label="area.label"
        :model-value="modelValue[area.value].shown"
        switch
        :title="`Shows the tooltips in ${area.where}. Reasons and terms still show while it is off.`"
        @update:model-value="turned(area.value, { shown: $event })"
      />
      <MagiciansNativeCheckbox
        class="ps-6"
        :data-testid="`tooltips-${area.value}-icons`"
        label="Also hide icon tooltips"
        :model-value="modelValue[area.value].hideIcons"
        switch
        title="Hides the icons' tooltips too, while the area's are off"
        :reason="
          modelValue[area.value].shown ? `Turn off the tooltips in ${area.where} first` : undefined
        "
        @update:model-value="turned(area.value, { hideIcons: $event })"
      />
      <MagiciansNativeCheckbox
        class="ps-6"
        :data-testid="`tooltips-${area.value}-submenus`"
        label="Show submenu tooltips"
        :model-value="modelValue[area.value].submenus"
        switch
        :title="`Shows the tooltips of the menu items in ${area.where} that open a submenu`"
        :reason="
          modelValue[area.value].shown ? undefined : `Turn on the tooltips in ${area.where} first`
        "
        @update:model-value="turned(area.value, { submenus: $event })"
      />
    </div>
  </fieldset>
</template>
