import type { Drawer, Group } from './layout.ts';

/**
 * Takes a tab out of its group or drawer. The tab beside it shows in place of one that showed, and
 * a group whose preview it was has none.
 */
export function removeFrom(holder: Group | Drawer, panel: string): void {
  const at = holder.panels.indexOf(panel);
  holder.panels.splice(at, 1);
  if (holder.active === panel) {
    holder.active = holder.panels[Math.min(at, holder.panels.length - 1)] ?? null;
  }
  if ('preview' in holder && holder.preview === panel) {
    delete holder.preview;
  }
}
