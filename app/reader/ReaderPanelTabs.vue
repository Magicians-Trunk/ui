<script setup lang="ts">
/**
 * The tab bar of a group of the reader's panels that move (`MagiciansReader`). A button of the bar
 * lists the moves of the tab that shows, which need no drag. A right-click on a tab lists those of
 * that tab. Every attribute that it gets goes to the bar. It is a component of its own, so only a
 * window whose panels move loads its menus.
 */
import type { ContextMenuItem } from '@nuxt/ui';
import { computed, nextTick, ref } from 'vue';
import MagiciansContextMenu from '../menus/MagiciansContextMenu.vue';
import MagiciansDropdownMenu from '../menus/MagiciansDropdownMenu.vue';
import MagiciansToolButton from '../toolbar/MagiciansToolButton.vue';
import { isElement } from '../windowing/follow-press.ts';
import { groupsOf, movePanel } from '../windowing/layout.ts';
import type { DropTarget, Group, Layout, Side } from '../windowing/layout.ts';
import MagiciansPanelTabs from '../windowing/MagiciansPanelTabs.vue';
import type { PanelTab } from '../windowing/panel-tabs.ts';

defineOptions({ inheritAttrs: false });
const props = defineProps<{
  group: Group;
  layout: Layout;
  /** What the bar shows: the group's name, and its tabs. */
  label: string;
  tabs: PanelTab[];
  /** Whether its panels can move now, as they can beside the page. */
  moves: boolean;
}>();
const emit = defineEmits<{
  /** Changes the window's layout. */
  change: [to: (now: Layout) => Layout];
}>();

const SPLITS: { side: Side; label: string }[] = [
  { side: 'top', label: 'Split Up' },
  { side: 'bottom', label: 'Split Down' },
  { side: 'left', label: 'Split Left' },
  { side: 'right', label: 'Split Right' },
];
const ALONG = [
  { step: 1, label: 'Move into Next Group', title: 'Moves this tab into the group after this one' },
  {
    step: -1,
    label: 'Move into Previous Group',
    title: 'Moves this tab into the group before this one',
  },
];

/** The tab that the right-click menu is for. */
const pressed = ref('');
function pressedOn(event: MouseEvent) {
  const tab = event
    .composedPath()
    .filter(isElement)
    .find(({ dataset }) => dataset.panelTab);
  if (tab) {
    pressed.value = tab.dataset.panelTab!;
  } else {
    // The empty part of the bar has no menu of its own, so the browser's shows.
    event.stopPropagation();
  }
}

/** The move that the person chose, which waits for its menu to close. */
let chosen: { panel: string; target: DropTarget } | undefined;
/**
 * Makes the chosen move once its menu has closed, and gives the tab the focus where it lands. A menu
 * that closes gives the focus back to what opened it, which the move can take off the page.
 */
async function closed(event: Event) {
  if (!chosen) {
    return;
  }
  event.preventDefault();
  const { panel, target } = chosen;
  chosen = undefined;
  emit('change', (now) => movePanel(now, panel, target));
  await nextTick();
  document.querySelector<HTMLElement>(`[data-panel-tab="${panel}"] [role=tab]`)!.focus();
}
const content = { onCloseAutoFocus: closed };

/** The groups of panels, in the layout's order. The page's own group is none of them. */
const groups = computed(() => groupsOf(props.layout.root).filter(({ lasting }) => !lasting));
/** The group `step` along from this one, round from the last to the first. */
function along(step: number): DropTarget {
  const at = groups.value.findIndex(({ id }) => id === props.group.id);
  return { kind: 'tab', groupId: groups.value.at((at + step) % groups.value.length)!.id };
}

/** The moves of a tab, and why it can't make one. */
function movesOf(panel: string): ContextMenuItem[][] {
  const alone = props.group.panels.length === 1;
  const last = groups.value.length === 1;
  const choose = (target: DropTarget) => (chosen = { panel, target });
  return [
    SPLITS.map(({ side, label }) => ({
      label,
      title: alone
        ? 'The group has only the one tab'
        : 'Moves this tab into a new group on that side',
      disabled: alone,
      onSelect: () => choose({ kind: 'split', groupId: props.group.id, side }),
    })),
    ALONG.map(({ step, label, title }) => ({
      label,
      title: last ? 'The window has only the one group of panels' : title,
      disabled: last,
      onSelect: () => choose(along(step)),
    })),
  ];
}
</script>

<template>
  <MagiciansContextMenu :items="movesOf(pressed)" :content="content" :disabled="!moves">
    <div @contextmenu.capture="pressedOn">
      <MagiciansPanelTabs v-bind="$attrs" :label="label" :tabs="tabs" :active="group.active">
        <template v-if="moves" #controls>
          <MagiciansDropdownMenu
            :items="movesOf(group.active!)"
            :content="{ ...content, align: 'end' }"
          >
            <MagiciansToolButton
              icon="i-lucide-move"
              label="Move Tab"
              says="Lists the places that this tab can move to"
            />
          </MagiciansDropdownMenu>
        </template>
      </MagiciansPanelTabs>
    </div>
  </MagiciansContextMenu>
</template>
