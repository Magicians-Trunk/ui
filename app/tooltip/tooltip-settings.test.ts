import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import MagiciansTooltipSettings from './MagiciansTooltipSettings.vue';
import type { TooltipGroupChoice } from './useTooltip.ts';

const AREAS = [
  { label: 'Binder', value: 'binder', where: 'the binder' },
  { label: 'Tabs', value: 'tabs', where: 'the row of open documents' },
] as const;

const CHOICES: Record<'binder' | 'tabs', TooltipGroupChoice> = {
  binder: { shown: false, hideIcons: false },
  tabs: { shown: true, hideIcons: true },
};

describe("Settings' rows for tooltip groups", () => {
  it('show their heading, or keep it for a screen reader where the page shows the name', async () => {
    const rows = await mountSuspended(MagiciansTooltipSettings, {
      props: { areas: AREAS, modelValue: CHOICES },
    });
    const heading = rows.find('legend');
    expect(heading.classes()).not.toContain('sr-only');
    await rows.setProps({ titled: true });
    expect(heading.text()).toBe('Tooltips');
    expect(heading.classes()).toContain('sr-only');
  });

  it('gives each area a switch for its tooltips, its icons and its submenus, saying where it is', async () => {
    const rows = await mountSuspended(MagiciansTooltipSettings, {
      props: { areas: AREAS, modelValue: CHOICES },
    });
    expect(rows.find('legend').text()).toBe('Tooltips');
    const binder = rows.find<HTMLInputElement>('[data-testid="tooltips-binder"]');
    const icons = rows.find<HTMLInputElement>('[data-testid="tooltips-tabs-icons"]');
    expect(binder.attributes('role')).toBe('switch');
    expect(binder.element.checked).toBe(false);
    expect(binder.attributes('title')).toBe(
      'Shows the tooltips in the binder. Reasons and terms still show while it is off.',
    );
    expect(icons.element.checked).toBe(true);
    expect(rows.find('[data-testid="tooltips-binder-icons"]').attributes('title')).toBe(
      "Hides the icons' tooltips too, while the area's are off",
    );
    const submenus = rows.find<HTMLInputElement>('[data-testid="tooltips-tabs-submenus"]');
    expect(submenus.element.checked).toBe(false);
    expect(submenus.attributes('role')).toBe('switch');
    expect(submenus.element.closest('label')!.textContent).toBe('Show submenu tooltips');
    expect(submenus.attributes('title')).toBe(
      'Shows the tooltips of the menu items in the row of open documents that open a submenu',
    );
    rows.unmount();
  });

  it("tells of a change as every area's choices, the one turned changed", async () => {
    const rows = await mountSuspended(MagiciansTooltipSettings, {
      props: { areas: AREAS, modelValue: CHOICES },
    });
    await rows.find('[data-testid="tooltips-binder"]').setValue(true);
    await rows.find('[data-testid="tooltips-binder-icons"]').setValue(true);
    await rows.find('[data-testid="tooltips-tabs-submenus"]').setValue(true);
    expect(rows.emitted('update:modelValue')).toEqual([
      [{ ...CHOICES, binder: { shown: true, hideIcons: false } }],
      [{ ...CHOICES, binder: { shown: false, hideIcons: true } }],
      [{ ...CHOICES, tabs: { shown: true, hideIcons: true, submenus: true } }],
    ]);
    rows.unmount();
  });

  it('keeps the value of a switch that has no effect now, disabled with its reason', async () => {
    const rows = await mountSuspended(MagiciansTooltipSettings, {
      props: {
        areas: AREAS,
        modelValue: { ...CHOICES, binder: { shown: true, hideIcons: true, submenus: true } },
        'onUpdate:modelValue': (modelValue: typeof CHOICES) => rows.setProps({ modelValue }),
      },
    });
    const own = rows.find('[data-testid="tooltips-binder"]');
    const part = (name: string) =>
      rows.find<HTMLInputElement>(`[data-testid="tooltips-binder-${name}"]`);
    const states = () =>
      ['icons', 'submenus'].map((name) => [
        part(name).element.checked,
        part(name).attributes('aria-disabled'),
      ]);
    expect(states()).toEqual([
      [true, 'true'],
      [true, undefined],
    ]);
    expect(part('icons').attributes()).toMatchObject({
      title: 'Turn off the tooltips in the binder first',
      'aria-description': 'Turn off the tooltips in the binder first',
    });
    await own.setValue(false);
    expect(states()).toEqual([
      [true, undefined],
      [true, 'true'],
    ]);
    expect(part('submenus').attributes()).toMatchObject({
      title: 'Turn on the tooltips in the binder first',
      'aria-description': 'Turn on the tooltips in the binder first',
    });
    await own.setValue(true);
    expect(states()).toEqual([
      [true, 'true'],
      [true, undefined],
    ]);
    rows.unmount();
  });
});
