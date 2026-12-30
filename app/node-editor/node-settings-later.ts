/**
 * The forms of the nodes' settings, in files of their own, which the browser loads once a node shows
 * its settings. An app that sets `nodeEditor.formsApart` gets them in place of those of `node-settings.ts`.
 */
import { defineAsyncComponent } from 'vue';
import type { AsyncComponentLoader } from 'vue';
import NodeEditorSettingsWait from './NodeEditorSettingsWait.vue';

/** What stands in the place of a form, at once, until the form has loaded, or where it can't load. */
const later = (loader: AsyncComponentLoader) =>
  defineAsyncComponent({
    loader,
    delay: 0,
    loadingComponent: NodeEditorSettingsWait,
    errorComponent: NodeEditorSettingsWait,
  });

/** The form of a row's settings, from `NodeEditorRowSettings.vue`. */
export const NodeEditorRowSettings = later(() => import('./NodeEditorRowSettings.vue'));
/** The form of a node's settings, from `NodeEditorSettings.vue`. */
export const NodeEditorSettings = later(() => import('./NodeEditorSettings.vue'));
