import type { JsonFormsSubStates } from '@jsonforms/core';
import { computed, inject } from 'vue';
import type { InjectionKey } from 'vue';
import type { FolderListing, NativeFolderDialog } from '../folder-picker/folders.ts';

/**
 * Lists folders through the query a folder control's `browse` option names (`folders.list`): the
 * dashboard that renders a wizard provides it, and calls its own SERVICE.
 */
export type FolderBrowser = (operation: string, path?: string) => Promise<FolderListing>;

/** The key by which a page provides its {@link FolderBrowser} to a wizard's folder controls. */
export const folderBrowserKey: InjectionKey<FolderBrowser> = Symbol('magicians-folder-browser');

/** The folder browser of a page that gives none: it says it cannot list folders. */
export const noFolderBrowser: FolderBrowser = () =>
  Promise.reject(new Error('This page cannot list folders'));

/** The form's whole data, which a control reads a sibling field from (`nameFrom`, `slugFrom`). */
export function useRootData() {
  const jsonforms = inject<JsonFormsSubStates>('jsonforms');
  return computed((): Record<string, unknown> => {
    const data: unknown = jsonforms?.core?.data;
    return typeof data === 'object' && data !== null
      ? Object.fromEntries(Object.entries(data))
      : {};
  });
}

/** The desktop app's folder dialog, which its preload script gives its pages as `window.trunk`. */
export function nativeFolderDialog(): NativeFolderDialog | undefined {
  const bridge: unknown = Reflect.get(globalThis, 'trunk');
  if (typeof bridge !== 'object' || bridge === null || !('pickFolder' in bridge)) {
    return undefined;
  }
  const pick = bridge.pickFolder;
  if (typeof pick !== 'function') {
    return undefined;
  }
  return {
    pickFolder: async () => {
      const path: unknown = await pick();
      return typeof path === 'string' ? path : undefined;
    },
  };
}

/** The longest short name: a Helm release name holds 53 characters at most. */
export const LONGEST_SHORT_NAME = 53;

/**
 * A name as a short name: lower case, a-z, 0-9 and single dashes (`My Home!` is `my-home`). It
 * never starts or ends with a dash.
 */
export const slug = (text: string) =>
  text
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replace(/^-/, '')
    .slice(0, LONGEST_SHORT_NAME)
    .replace(/-$/, '');
