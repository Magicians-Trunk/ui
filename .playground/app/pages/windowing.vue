<script setup lang="ts">
/**
 * The windowing with made-up views: a page in the middle, an outline on its left, and notes and
 * tasks on its right, each an editor group in free splits (`windowing/split-window.ts`). Drag a
 * tab onto another group's tab bar, onto any side of any group to split it there, or to the
 * window's edge, and drag the empty part of a tab bar to move the whole group. Drag a sash, or
 * move it with the arrow keys. Fold a group from its tab bar, and bring it back on any tab from its
 * strip. Make the window narrow to slide the other groups over the page. Save and restore layouts,
 * which this page alone keeps. Windows of their own need a desktop app, so this page has none.
 */
import type { PanelTab } from '../../../app/windowing/panel-tabs.ts';
import { activate, createLayout, groupsOf } from '../../../app/windowing/layout.ts';
import { canCollapse, collapse } from '../../../app/windowing/layout-fold.ts';
import type { Group, Layout, LayoutNode } from '../../../app/windowing/layout.ts';
import { groupOf } from '../../../app/windowing/split-window.ts';
import { placed } from '../../../app/windowing/press.ts';
import {
  withLayout,
  withoutLayout,
  DEFAULT_LAYOUT,
  layoutNamed,
} from '../../../app/windowing/saved-layouts.ts';
import type { SavedLayout } from '../../../app/windowing/saved-layouts.ts';
import { useSplitWindow } from '../../../app/windowing/useSplitWindow.ts';
import { usePanelDrag } from '../../../app/windowing/usePanelDrag.ts';
import MagiciansPanelPlace from '../../../app/windowing/MagiciansPanelPlace.vue';
import MagiciansPanelTabs from '../../../app/windowing/MagiciansPanelTabs.vue';
import MagiciansPageHeader from '../../../app/shell/MagiciansPageHeader.vue';
import { UButton } from '#components';
import MagiciansNativeCheckbox from '../../../app/native-controls/MagiciansNativeCheckbox.vue';
import MagiciansPaneEdge from '../../../app/windowing/MagiciansPaneEdge.vue';
import MagiciansPanelDrop from '../../../app/windowing/MagiciansPanelDrop.vue';
import MagiciansLayoutsDialog from '../../../app/windowing/MagiciansLayoutsDialog.vue';
import { ref, toRaw } from 'vue';

const NAMES: Record<string, string> = {
  page: 'Page',
  outline: 'Outline',
  notes: 'Notes',
  tasks: 'Tasks',
};
const nameOf = (panel: string) => NAMES[panel]!;
const groupOfPanels = (id: string, panels: string[]): Group => ({
  type: 'group',
  id,
  panels,
  active: panels[0]!,
  collapsed: false,
});
const firstLayout = (): Layout => ({
  ...createLayout(),
  nextId: 2,
  root: {
    type: 'split',
    id: 's1',
    dir: 'row',
    children: [
      groupOfPanels('outline', ['outline']),
      groupOfPanels('page', ['page']),
      groupOfPanels('side', ['notes', 'tasks']),
    ],
    sizes: [16, 46, 18],
    collapsed: false,
  },
});

const layout = ref<Layout>(firstLayout());
const fold = ref(true);
/** The group that holds the page, which folds last and fills a narrow window. */
const keep = () => groupOf(layout.value, 'page')!.id;
const window = useSplitWindow({
  layout,
  keep,
  fold: () => fold.value,
});
const { fit, edge, edges, wide, over, groups } = window;
/** A group's name: its tabs' names. */
const labelOf = (group: Group) => group.panels.map(nameOf).join(' · ');
const groupName = (now: Layout, id: string) =>
  labelOf(groupsOf(now.root).find((each) => each.id === id)!);
/** A part of a split, by its groups' names, as its edge says what it resizes. */
const placeName = (node: LayoutNode) => {
  const name = groupsOf(node).map(labelOf).join(', ');
  return { name, said: name };
};
/** Any tab goes anywhere, and the window's edges split the whole window. */
const drag = usePanelDrag({
  layout,
  fit,
  title: nameOf,
  groupName,
  rules: () => ({ drawers: false, splits: true }),
});

const tabsOf = (group: Group): PanelTab[] =>
  group.panels.map((panel) => ({
    id: panel,
    title: nameOf(panel),
    says: `Shows the ${nameOf(panel).toLowerCase()}`,
  }));
/** Shows a tab in its group, as the person chooses its tab. */
const choose = (panel: string) => {
  const next = structuredClone(toRaw(layout.value));
  groupOf(next, panel)!.active = panel;
  layout.value = next;
};
const LOOK = {
  header: 'shrink-0',
  body: 'flex flex-1 flex-col overflow-y-auto p-3 text-sm text-muted',
};

const layoutsOpen = ref(false);
const saved = ref<SavedLayout[]>([]);
const save = (name: string) =>
  (saved.value = withLayout(saved.value, name, structuredClone(toRaw(layout.value))));
const restore = (name: string) =>
  (layout.value = structuredClone(
    name === DEFAULT_LAYOUT ? firstLayout() : toRaw(layoutNamed(saved.value, name)!.layout),
  ));
const remove = (name: string) => (saved.value = withoutLayout(saved.value, name));
</script>

<template>
  <div class="fixed inset-0 overflow-hidden">
    <template v-for="each in groups" :key="each.group.id">
      <MagiciansPanelPlace
        :id="each.group.id"
        :open="over === each.group.id"
        :side="each.side ?? 'left'"
        :upright="each.upright"
        :collapsed="each.folded"
        :place="{ position: 'absolute', ...placed(each.rect) }"
        :label="labelOf(each.group)"
        :says="`Brings back ${labelOf(each.group)}`"
        :tabs="tabsOf(each.group)"
        :menu="{ side: each.side ?? 'left' }"
        :ui="LOOK"
        class="border-default bg-default"
        @update:open="over = undefined"
        @restore="window.showPlaced(each.group.active!)"
        @restore-tab="(tab) => (layout = activate(toRaw(layout), tab))"
      >
        <template #header="{ beside }">
          <MagiciansPanelTabs
            :label="labelOf(each.group)"
            :tabs="tabsOf(each.group)"
            :active="each.group.active"
            :carried="drag.carriedPanel.value"
            :can-collapse="beside && wide && canCollapse(layout, each.group.id)"
            @press="(event, tab) => beside && drag.press(event, tab)"
            @press-bar="(event) => beside && drag.pressGroup(event, each.group.id)"
            @activate="choose"
            @collapse="layout = collapse(toRaw(layout), each.group.id)"
          />
        </template>
        <template v-if="each.group.active === 'page'">
          <MagiciansPageHeader title="The windowing" description="Made-up views in free splits" />
          <div class="flex flex-wrap items-center gap-3">
            <UButton
              label="Layouts"
              title="Opens the layouts saved on this page"
              @click="layoutsOpen = true"
            />
            <MagiciansNativeCheckbox v-model="fold" label="Fold groups to fit the window" />
          </div>
          <p>
            Drag a tab onto another group's tab bar, onto any side of any group to split it there,
            or to the window's edge. Drag the empty part of a tab bar to move the whole group. Drag
            a sash, or Tab to it and press the arrows. Collapse a group from its tab bar, and click
            a tab on its strip to bring it back on that tab. Make the window narrow, under 64rem, to
            slide the other groups over the page.
          </p>
        </template>
        <p v-else>Made-up contents of {{ nameOf(each.group.active!) }}.</p>
      </MagiciansPanelPlace>
    </template>
    <template v-if="wide">
      <MagiciansPaneEdge
        v-for="each in edges"
        :key="`${each.splitId}:${each.index}`"
        :edge="each"
        :layout="layout"
        :keep="keep()"
        :name-of="placeName"
        @start="edge.start(each.splitId, each.index)"
        @move="edge.move"
        @end="edge.end"
        @fold="edge.fold"
        @even="edge.even"
      />
    </template>
    <MagiciansPanelDrop v-if="drag.picture.value" :picture="drag.picture.value" />
    <MagiciansLayoutsDialog
      v-model:open="layoutsOpen"
      app="the playground"
      :built-in="[DEFAULT_LAYOUT]"
      description="Save how this page's panels are laid out under a name, and restore a saved layout. They are kept on this page only."
      :saved="saved"
      @save="save"
      @restore="restore"
      @delete="remove"
    />
  </div>
</template>
