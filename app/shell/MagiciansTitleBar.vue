<script setup lang="ts">
/**
 * A window's own title bar, across its top, as VS Code's is: the window's name in its centre, with
 * a tooltip that says more where there is more, such as where a project is on the computer, and the
 * window's own buttons at its end. In the desktop app it alone moves the window, by the one
 * drag-bar rule (`window-bar`), and on macOS it leaves the window's buttons their room at its start
 * (`inset`). A tab bar never moves the window, as a drag there moves a tab or a group.
 */
defineProps<{
  /** The window's name, and what its tooltip says of it, where that is more than the name. */
  name: string;
  path?: string | undefined;
  /** Whether the macOS window buttons stand at the bar's start. */
  inset?: boolean;
}>();
defineSlots<{
  /** The name, where the window draws it itself, such as a link home. */
  name?(): unknown;
  /** What stands at the bar's start, such as the row of the window's layouts. */
  start?(): unknown;
  /** The window's own buttons. */
  default?(): unknown;
}>();
</script>

<template>
  <header
    data-slot="title-bar"
    class="window-bar fixed inset-x-0 top-0 grid h-(--windowing-row) grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-b border-default bg-muted px-2"
    :class="inset && 'ps-[calc(var(--window-lights)+0.5rem)]'"
  >
    <div class="flex min-w-0 items-center">
      <slot name="start" />
    </div>
    <slot name="name">
      <span
        class="min-w-0 truncate text-xs font-medium text-toned"
        data-tooltip="always"
        :title="path ?? name"
        >{{ name }}</span
      >
    </slot>
    <div class="flex items-center justify-end gap-0.5">
      <slot />
    </div>
  </header>
</template>
