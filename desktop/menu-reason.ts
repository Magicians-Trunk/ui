import type { MenuItemConstructorOptions } from 'electron';

/**
 * A menu item's name, with why it is off when there is a reason: the reason is only its tooltip,
 * never text in the menu. A Mac would draw a `sublabel` under the name, so the code never makes
 * one.
 */
export function withReason(
  label: string,
  reason: string | undefined,
): Pick<MenuItemConstructorOptions, 'label' | 'toolTip'> {
  return reason === undefined ? { label } : { label, toolTip: reason };
}

/**
 * A native menu's template with each name as written: Electron reads one `&` as the mark of a key to
 * press, and leaves it out, so a name that holds one gives it twice.
 */
export function plainNames(
  template: readonly MenuItemConstructorOptions[],
): MenuItemConstructorOptions[] {
  return template.map(({ label, submenu, ...item }) => ({
    ...item,
    ...(label === undefined ? {} : { label: label.replaceAll('&', '&&') }),
    ...(submenu === undefined
      ? {}
      : { submenu: Array.isArray(submenu) ? plainNames(submenu) : submenu }),
  }));
}

/**
 * A native menu's template as the code builds it: no item, at any depth, carries a `sublabel`,
 * which a Mac prints under its name. One that had one says it as its tooltip instead, unless it
 * has its own. Every native menu goes through `buildMenu`, which passes its template through
 * here.
 */
export function withoutSublabels(
  template: readonly MenuItemConstructorOptions[],
): MenuItemConstructorOptions[] {
  return template.map(({ sublabel, submenu, ...item }) => ({
    ...item,
    ...(sublabel === undefined || item.toolTip !== undefined ? {} : { toolTip: sublabel }),
    ...(Array.isArray(submenu) ? { submenu: withoutSublabels(submenu) } : {}),
    ...(submenu === undefined || Array.isArray(submenu) ? {} : { submenu }),
  }));
}

/**
 * Each item of a native menu's template, at any depth, that breaks the rule for disabled items: one
 * that is off with no reason as its tooltip, or one that carries a `sublabel`. The labels down to
 * each one name it. `off` names the ids that the app turns off after it builds the menu, as an
 * app does for an item whose state changes often. Separators, headers and the system's own role
 * items, which the system turns off itself, stay out of it.
 */
export function unreasonedItems(
  template: readonly MenuItemConstructorOptions[],
  off: ReadonlySet<string> = new Set(),
  path: readonly string[] = [],
): string[] {
  return template.flatMap((item) => {
    const at = [...path, item.label ?? item.role ?? item.id ?? item.type ?? '?'].join(' > ');
    const own = item.type !== 'separator' && item.type !== 'header' && item.role === undefined;
    const disabled = item.enabled === false || (item.id !== undefined && off.has(item.id));
    const found = [
      ...(own && disabled && item.toolTip === undefined ? [`${at}: off with no reason`] : []),
      ...(item.sublabel === undefined ? [] : [`${at}: a sublabel`]),
    ];
    const below = Array.isArray(item.submenu) ? unreasonedItems(item.submenu, off, [at]) : [];
    return [...found, ...below];
  });
}
