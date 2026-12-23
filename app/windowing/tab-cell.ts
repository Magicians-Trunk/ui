/** The cell of a panel's tab in a tab bar, or in anything that holds the bar, if it draws one. */
export const tabCell = (holder: HTMLElement, panel: string) =>
  holder.querySelector<HTMLElement>(`[data-panel-tab="${CSS.escape(panel)}"]`);
