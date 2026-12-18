import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { vi } from 'vitest';
import { nextTick } from 'vue';
import type { BrowseFolders } from '../app/folder-picker/folders.ts';

/** A shared folder `/s` with `projects/garden` (a PROJECT), `projects/full`, and `projects/new`. */
export const tree: Record<string, { name: string; project?: boolean; empty?: boolean }[]> = {
  '/s': [{ name: 'projects' }],
  '/s/projects': [
    { name: 'garden', project: true },
    { name: 'full' },
    { name: 'new', empty: true },
  ],
  '/s/projects/garden': [],
  '/s/projects/full': [],
  '/s/projects/new': [],
};
/** Lists a folder of the shared tree, as a SERVICE's folder query does. */
async function listFolders(path = '/s'): ReturnType<BrowseFolders> {
  const entries = tree[path];
  if (!entries) {
    throw new Error(`${path} is not inside /s`);
  }
  return {
    root: '/s',
    path,
    ...(path !== '/s' && { parent: path.slice(0, path.lastIndexOf('/')) || '/s' }),
    folders: entries.map(({ name, project = false, empty = false }) => ({
      name,
      path: `${path}/${name}`,
      project,
      empty,
    })),
  };
}
export const browse = vi.fn<BrowseFolders>(listFolders);

/** Everything a test mounted, unmounted after it, so its buttons are gone. */
export const mounted: { unmount: () => void }[] = [];
export const mount: typeof mountSuspended = async (component, options) => {
  const wrapper = await mountSuspended(component, options);
  mounted.push(wrapper);
  return wrapper;
};
/** Unmounts what a test mounted, and puts back the folder lister and the globals. */
export function cleanUp() {
  for (const wrapper of mounted.splice(0)) {
    wrapper.unmount();
  }
  browse.mockClear();
  vi.unstubAllGlobals();
  document.body.querySelectorAll('[role="dialog"]').forEach((dialog) => dialog.remove());
}

/** Lets what a press started finish: its promises, then the render they cause. */
export async function settle() {
  await flushPromises();
  await nextTick();
  await flushPromises();
}
export const buttons = () => [...document.body.querySelectorAll('button')];
export async function click(label: string) {
  const button = buttons().find((candidate) => candidate.textContent?.trim() === label);
  if (!button) {
    throw new Error(
      `No ${label}: ${buttons()
        .map((b) => b.textContent?.trim() ?? '')
        .join(', ')}`,
    );
  }
  button.click();
  await settle();
}
