import { mountSuspended } from '@nuxt/test-utils/runtime';
import MagiciansApp from '../app/shell/MagiciansApp.vue';
import { defineComponent, h } from 'vue';
import type { Component } from 'vue';

/** Mounts a component inside `MagiciansApp`, as every app's page is, for its providers. */
export const mountInApp = (
  component: Component,
  { props, slots }: { props?: Record<string, unknown>; slots?: Record<string, () => unknown> } = {},
) =>
  mountSuspended(
    defineComponent({
      setup: () => () => h(MagiciansApp, null, () => h(component, props ?? {}, slots)),
    }),
    { attachTo: document.body },
  );
