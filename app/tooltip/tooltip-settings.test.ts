import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import MagiciansTooltipSettings from '../app/components/MagiciansTooltipSettings.vue';

const AREAS = [
  { label: 'Binder', value: 'binder', where: 'the binder' },
  { label: 'Tabs', value: 'tabs', where: 'the row of open documents' },
] as const;
const CHOICES = {
  binder: { shown: false, hideIcons: false },
  tabs: { shown: true, hideIcons: true },
};

describe("Settings' rows for tooltip groups", () => {
  it('gives each area a switch for its tooltips and one for its icons, saying where it is', async () => {
    const rows = await mountSuspended(MagiciansTooltipSettings, {
      props: { areas: AREAS, modelValue: CHOICES },
    });
    expect(rows.find('legend').text()).toBe('Tooltips');
    const binder = rows.find<HTMLInputElement>('[data-testid="tooltips-binder"]');
    const icons = rows.find<HTMLInputElement>('[data-testid="tooltips-tabs-icons"]');
    expect(binder.attributes('role')).toBe('switch');
    expect(binder.element.checked).toBe(false);
    expect(binder.attributes('title')).toBe(
      'Shows the tooltips in the binder; reasons and terms still show while off',
    );
    expect(icons.element.checked).toBe(true);
    expect(icons.attributes('title')).toBe(
      "Hides the icons' tooltips too, while the area's are off",
    );
    rows.unmount();
  });

  it("tells of a change as every area's choices, the one turned changed", async () => {
    const rows = await mountSuspended(MagiciansTooltipSettings, {
      props: { areas: AREAS, modelValue: CHOICES },
    });
    await rows.find('[data-testid="tooltips-binder"]').setValue(true);
    await rows.find('[data-testid="tooltips-tabs-icons"]').setValue(false);
    expect(rows.emitted('update:modelValue')).toEqual([
      [{ ...CHOICES, binder: { shown: true, hideIcons: false } }],
      [{ ...CHOICES, tabs: { shown: true, hideIcons: false } }],
    ]);
    rows.unmount();
  });
});
