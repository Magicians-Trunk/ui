/** Has an element's text run past its box, as a long name does in a narrow one. */
export function cutOff(element: HTMLElement) {
  Object.defineProperty(element, 'clientWidth', { configurable: true, value: 40 });
  Object.defineProperty(element, 'scrollWidth', { configurable: true, value: 120 });
}
