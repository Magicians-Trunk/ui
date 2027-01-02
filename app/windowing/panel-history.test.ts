/** Back and Forward of an editor group, and the list of steps that a right-click on each opens. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountInApp } from '../../test/in-app.ts';
import MagiciansPanelHistory from './MagiciansPanelHistory.vue';

afterEach(() => {
  vi.useRealTimers();
});

const button = (label: string) =>
  document.querySelector<HTMLElement>(`button[aria-label="${label}"]`)!;
const steps = () => [...document.querySelectorAll<HTMLElement>('[role=menuitem]')];

async function mounted(back: string[], forward: string[]) {
  const go = vi.fn<(steps: number) => void>();
  const page = await mountInApp(MagiciansPanelHistory, {
    props: { back, forward, backKeys: '⌘[', onGo: go },
  });
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'],
  });
  return { page, go };
}

async function rightClicked(label: string) {
  button(label).dispatchEvent(
    new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 4, clientY: 4 }),
  );
  await vi.advanceTimersByTimeAsync(100);
}

describe('MagiciansPanelHistory', () => {
  it('goes a step each way, and says where', async () => {
    const { page, go } = await mounted(['Install', 'Overview'], ['Settings']);
    expect(button('Back').title).toBe('Goes back to Install (⌘[)');
    expect(button('Forward').title).toBe('Goes forward to Settings');
    button('Back').click();
    button('Forward').click();
    expect(go.mock.calls).toEqual([[-1], [1]]);
    page.unmount();
  });

  it('lists the steps on a right-click, and goes to the one chosen', async () => {
    const { page, go } = await mounted(['Install', 'Overview'], ['Settings']);
    await rightClicked('Back');
    expect(steps().map((each) => [each.textContent, each.title])).toEqual([
      ['Install', 'Goes back to Install'],
      ['Overview', 'Goes back to Overview'],
    ]);
    steps()[1]!.click();
    await vi.advanceTimersByTimeAsync(100);
    expect(go.mock.calls).toEqual([[-2]]);
    page.unmount();
  });

  it('goes once the list has closed, and leaves the focus where the step puts it', async () => {
    const { page, go } = await mounted(['Install', 'Overview'], []);
    const text = document.body.appendChild(document.createElement('textarea'));
    go.mockImplementation(() => text.focus());
    button('Back').focus();
    await rightClicked('Back');
    steps()[0]!.click();
    expect(go).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(100);
    expect(go.mock.calls).toEqual([[-1]]);
    expect(document.activeElement).toBe(text);
    await rightClicked('Back');
    steps()[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await vi.advanceTimersByTimeAsync(100);
    expect(steps()).toEqual([]);
    expect(go).toHaveBeenCalledOnce();
    text.remove();
    page.unmount();
  });

  it('is disabled with nowhere to go, says so, and lists nothing', async () => {
    const { page, go } = await mounted([], []);
    for (const [label, reason] of [
      ['Back', 'This group showed nothing before this'],
      ['Forward', 'No step back was made to go forward from'],
    ] as const) {
      expect(button(label).title).toBe(reason);
      expect(button(label).getAttribute('aria-disabled')).toBe('true');
      button(label).click();
      await rightClicked(label);
      expect(steps()).toEqual([]);
    }
    expect(go).not.toHaveBeenCalled();
    page.unmount();
  });
});
