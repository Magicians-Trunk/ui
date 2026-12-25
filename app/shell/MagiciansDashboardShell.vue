<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui';
import { useLocale } from '@nuxt/ui/composables';
import MagiciansAppLinks from '../launcher/MagiciansAppLinks.vue';
import MagiciansLevelBar from '../levels/MagiciansLevelBar.vue';
import type { LevelsNotOffered } from '../levels/levels.ts';
import MagiciansPanelCollapse from '../windowing/MagiciansPanelCollapse.vue';
import MagiciansPanelStrip from '../windowing/MagiciansPanelStrip.vue';
import { inTheApp } from '../levels/useScreenLevel.ts';
import MagiciansTooltip from '../tooltip/MagiciansTooltip.vue';
import { useMagiciansUnavailable } from '../tooltip/useMagiciansUnavailable.ts';
import { edgeFade, useScrollEdges } from './useScrollEdges.ts';
import { withoutInlineReasons } from '../menus/menu-items.ts';
import {
  UDashboardGroup,
  UHeader,
  UButton,
  UNavigationMenu,
  USkeleton,
  UColorModeButton,
  UDashboardSidebar,
  UTheme,
  UFooter,
} from '#components';
import { computed, onMounted, ref, useTemplateRef } from 'vue';
import { useColorMode } from '#imports';

/**
 * The frame of every dashboard. Its header holds the way back to the Launcher (`launcher`, left
 * out on the Launcher itself) above the dashboard's name, its menu, and in one corner the dark mode
 * toggle and the person's account. The way back and the name keep their place, and the bar cuts
 * the name off past a third of its width. Each menu entry keeps its whole name, and a menu longer
 * than the room left scrolls across, with a fade at each edge it has more past. On a narrow screen
 * the menu opens from a button there. Inside the desktop app the page is dark or light as the
 * app's Settings say, so the toggle is the plain browser's alone. Under the header come the
 * screen's level, with those that the page does not offer (`levelsNotOffered`) disabled, each with
 * its reason. Then comes the page, in the default slot. Its `wizards` go in a column on the left of
 * the page, each by its whole title, which wraps. The column starts collapsed to a strip that brings
 * it back. A person can open, widen and collapse it, and it keeps that choice. On a narrow screen
 * the column is a drawer, which slides out from the same strip on the left edge. A wizard that
 * cannot run now is `aria-disabled`, with its reason as its tooltip and accessible description. The
 * apps its SERVICE routes go in the footer. `null` while they are not known yet keeps the footer's
 * space with a skeleton row, and none leaves the
 * footer out. A menu entry that the person cannot use now is `aria-disabled`, with its reason as
 * its `title`. It holds the page's one tooltip, read from each control's `title`, and drops presses
 * on controls that are `aria-disabled`, so they can still say why.
 */
const props = withDefaults(
  defineProps<{
    title: string;
    items: NavigationMenuItem[][];
    wizards?: NavigationMenuItem[];
    links?: { title: string; url: string }[] | null;
    launcher?: string;
    levelsNotOffered?: LevelsNotOffered;
  }>(),
  { wizards: () => [], links: () => [], launcher: undefined, levelsNotOffered: () => ({}) },
);
/** The wizards as the column draws them: an unavailable one says why only in its tooltip. */
const shownWizards = computed(() => withoutInlineReasons(props.wizards));
/** Whether the wizards' drawer is out, on a narrow screen. */
const wizardsOut = ref(false);
/** Whether the wizards' column is collapsed, until the person's own choice, which it keeps. */
const wizardsCollapsed = ref(true);
const colorMode = useColorMode();
/** Whether the desktop app holds the page, which the server cannot tell. */
const inApp = ref<boolean>();
onMounted(() => {
  inApp.value = inTheApp();
  if (inApp.value) {
    colorMode.preference = 'system';
  }
});
useMagiciansUnavailable();
const { t } = useLocale();
/** The header's menu, which scrolls across when it is longer than the bar, and fades where more is. */
const menuRow = useTemplateRef<HTMLElement>('menuRow');
const { before, after } = useScrollEdges(computed(() => menuRow.value ?? undefined));
/** The menu row's style key, there only when it fades (see: `edgeFade`). */
const menuFade = computed(() => {
  const fade = edgeFade(before.value, after.value);
  return fade ? { style: fade } : {};
});
</script>

<template>
  <UDashboardGroup unit="rem" class="flex-col">
    <UHeader
      :title="title"
      class="shrink-0"
      :ui="{
        container: 'max-w-none',
        left: 'min-w-0 lg:max-w-[33%] lg:flex-none lg:shrink-0',
        center: 'min-w-0 flex-1',
        right: 'shrink-0 lg:flex-none',
      }"
    >
      <!-- Nuxt UI's own toggle, with its label as its tooltip too. -->
      <template #toggle="{ open, toggle, ui }">
        <UButton
          color="neutral"
          variant="ghost"
          :aria-label="t(open ? 'header.close' : 'header.open')"
          :title="t(open ? 'header.close' : 'header.open')"
          :icon="open ? 'i-lucide-x' : 'i-lucide-menu'"
          :class="ui.toggle({ toggleSide: 'right' })"
          @click="toggle"
        />
      </template>
      <template #left>
        <div class="flex min-w-0 flex-col items-start">
          <UButton
            v-if="launcher"
            :to="launcher"
            external
            variant="link"
            color="neutral"
            size="xs"
            class="max-w-full p-0"
            icon="i-lucide-arrow-left"
            title="Goes back to the Launcher"
          >
            Launcher
          </UButton>
          <span class="max-w-full truncate font-semibold" :title="title">{{ title }}</span>
        </div>
      </template>
      <div
        ref="menuRow"
        class="min-w-0 overflow-x-auto"
        data-header-menu
        v-bind="menuFade"
        :data-more-before="before || undefined"
        :data-more-after="after || undefined"
      >
        <UNavigationMenu :items="items" class="w-max [&>div]:shrink-0" :ui="{ item: 'shrink-0' }" />
      </div>
      <template #right>
        <USkeleton v-if="inApp === undefined" class="size-8" />
        <UColorModeButton v-else-if="!inApp" />
        <slot name="account" />
      </template>
      <template #body>
        <!-- Long entries (a wizard's title) wrap rather than end in "...". -->
        <UNavigationMenu
          :items="items"
          orientation="vertical"
          :ui="{ linkLabel: 'whitespace-normal text-left' }"
        />
      </template>
    </UHeader>
    <MagiciansLevelBar :levels-not-offered="levelsNotOffered" />
    <div class="flex min-h-0 flex-1">
      <template v-if="wizards.length">
        <!-- On a narrow screen the column is a drawer, and this strip on its edge slides it out. -->
        <MagiciansPanelStrip
          class="shrink-0 border-e border-default lg:hidden"
          label="Wizards"
          says="Brings back the wizards"
          upright
          data-wizards-strip
          @restore="wizardsOut = true"
        />
        <!-- Sized in rem, so a long title wraps the same at any window width. -->
        <UDashboardSidebar
          id="wizards"
          v-model:open="wizardsOut"
          v-model:collapsed="wizardsCollapsed"
          aria-label="Wizards"
          resizable
          collapsible
          :default-size="16"
          :min-size="12"
          :max-size="28"
          :collapsed-size="2.5"
          toggle-side="right"
          :ui="{
            root: 'min-h-0 min-w-0 border-e border-default',
            header: 'justify-between in-data-[collapsed=true]:hidden',
            body: 'px-2 in-data-[collapsed=true]:p-0',
          }"
        >
          <!-- The drawer's close, with its label as its tooltip too. -->
          <template #toggle="{ toggle }">
            <UButton
              color="neutral"
              variant="ghost"
              icon="i-lucide-x"
              aria-label="Close the wizards"
              title="Puts the wizards away"
              @click="toggle"
            />
          </template>
          <template #header="{ collapsed, collapse }">
            <template v-if="!collapsed">
              <span class="font-semibold">Wizards</span>
              <MagiciansPanelCollapse
                class="max-lg:hidden"
                can-collapse
                @collapse="collapse(true)"
              />
            </template>
          </template>
          <template #default="{ collapsed, collapse }">
            <MagiciansPanelStrip
              v-if="collapsed"
              class="h-full w-full"
              label="Wizards"
              says="Brings back the wizards"
              upright
              @restore="collapse(false)"
            />
            <!-- Long entries (a wizard's title) wrap rather than end in "...". -->
            <UNavigationMenu
              v-else
              :items="shownWizards"
              orientation="vertical"
              :ui="{ linkLabel: 'whitespace-normal text-left' }"
            />
          </template>
        </UDashboardSidebar>
      </template>
      <!-- The column has no toggle in a page's navbar: its strip slides it out. -->
      <UTheme :props="{ dashboardNavbar: { toggle: false } }">
        <!-- A panel's own small-screen height would push its end out from under the bar. -->
        <div class="flex min-h-0 min-w-0 flex-1 [&>*]:min-h-0!"><slot /></div>
      </UTheme>
    </div>
    <UFooter
      v-if="links === null || links.length"
      class="shrink-0 border-t border-default"
      :ui="{ container: 'max-w-none py-2 lg:py-2' }"
    >
      <template #left>
        <!-- As tall as a row of app links, so the page does not move when they come. -->
        <USkeleton v-if="links === null" class="h-8 w-40" />
        <MagiciansAppLinks v-else :links="links" />
      </template>
    </UFooter>
    <MagiciansTooltip />
  </UDashboardGroup>
</template>
