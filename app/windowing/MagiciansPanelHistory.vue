<script setup lang="ts">
/**
 * Back and Forward of an editor group, for the end of its tab bar, before its own controls
 * (`MagiciansPanelControls`). Each button names where it goes in its tooltip, and with nowhere to
 * go it is disabled and says so. A right-click on one lists its steps, the nearest first.
 */
import { computed } from 'vue';
import MagiciansContextMenu from '../menus/MagiciansContextMenu.vue';
import MagiciansToolButton from '../toolbar/MagiciansToolButton.vue';
import { saysKeys } from '../toolbar/says-keys.ts';

const {
  back,
  forward,
  backKeys = undefined,
  forwardKeys = undefined,
  portal = undefined,
} = defineProps<{
  /** The names of what the group showed before, the nearest first. */
  back: readonly string[];
  /** The names of what a step back left, the nearest first. */
  forward: readonly string[];
  /** The keys of each command, as the app writes them, such as "⌘[", which end its tooltip. */
  backKeys?: string | undefined;
  forwardKeys?: string | undefined;
  /** The page of a window of its own, which the lists show in. */
  portal?: HTMLElement | undefined;
}>();
const emit = defineEmits<{
  /** Goes that many steps, back below 0. */
  go: [steps: number];
}>();

/** The steps that the person chose in a list, until it has closed. */
let chosen: number | undefined;
/** Goes the steps chosen once the list has closed, so that the focus goes where they put it. */
function closed(event: Event) {
  const steps = chosen;
  chosen = undefined;
  if (steps !== undefined) {
    event.preventDefault();
    emit('go', steps);
  }
}

const sides = computed(() => [
  {
    label: 'Back',
    icon: 'i-lucide-arrow-left',
    way: -1,
    names: back,
    keys: backKeys,
    says: 'Goes back to',
    none: 'This group showed nothing before this',
  },
  {
    label: 'Forward',
    icon: 'i-lucide-arrow-right',
    way: 1,
    names: forward,
    keys: forwardKeys,
    says: 'Goes forward to',
    none: 'No step back was made to go forward from',
  },
]);
</script>

<template>
  <MagiciansContextMenu
    v-for="{ label, icon, way, names, keys, says, none } in sides"
    :key="label"
    :content="{ onCloseAutoFocus: closed }"
    :disabled="names.length === 0"
    :items="
      names.map((name, at) => ({
        label: name,
        title: `${says} ${name}`,
        onSelect: () => (chosen = way * (at + 1)),
      }))
    "
    :modal="false"
    :portal="portal"
  >
    <MagiciansToolButton
      :icon="icon"
      :label="label"
      :says="saysKeys(`${says} ${names[0]}`, keys)"
      :reason="names.length === 0 ? none : undefined"
      @click="emit('go', way)"
    />
  </MagiciansContextMenu>
</template>
