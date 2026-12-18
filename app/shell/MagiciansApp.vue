<script setup lang="ts">
/**
 * The root of every app's page: Nuxt UI's `UApp`, with the toasts and the component defaults that
 * every app of The Trunk shares, inside its `UTheme`.
 */
import type { ThemeDefaults, ToastProps } from '@nuxt/ui';
import type { ButtonHTMLAttributes } from 'vue';
import { UTheme, UApp } from '#components';

/**
 * A person can choose and copy a toast's words, like any other message. A swipe away would take
 * the drag that chooses them, so a toast goes by its close button and its time instead.
 */
const TOASTER = { disableSwipe: true } as const;

/**
 * A toast's close button is icon-only, so its tooltip says what it does. Nuxt UI types the button
 * by its props alone, and Vue passes the `title` through to the button as an attribute.
 */
const close: Exclude<ToastProps['close'], boolean | undefined> & ButtonHTMLAttributes = {
  title: 'Closes this message',
};

/** The defaults every app gives Nuxt UI's components. */
const THEME = { toast: { close } } satisfies ThemeDefaults;
</script>

<template>
  <UTheme :props="THEME">
    <UApp :toaster="TOASTER">
      <slot />
    </UApp>
  </UTheme>
</template>
