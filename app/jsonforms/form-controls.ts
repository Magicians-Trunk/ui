import { toDataPath } from '@jsonforms/core';
import type { UISchemaElement } from '@jsonforms/core';

/**
 * Each control that `element` holds, itself included: the path of its field, and whether the form
 * shows it. `isShown` says whether an element's own rule
 * shows it. A control in a hidden layout is hidden too.
 */
export function controlsIn(
  element: UISchemaElement,
  isShown: (element: UISchemaElement) => boolean,
  around = true,
): { path: string; shown: boolean }[] {
  const shown = around && isShown(element);
  const scope: unknown = Reflect.get(element, 'scope');
  const elements: unknown = Reflect.get(element, 'elements');
  return [
    ...(typeof scope === 'string' ? [{ path: toDataPath(scope), shown }] : []),
    ...(Array.isArray(elements)
      ? elements.flatMap((held: UISchemaElement) => controlsIn(held, isShown, shown))
      : []),
  ];
}
