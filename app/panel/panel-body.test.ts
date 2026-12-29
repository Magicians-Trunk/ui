import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import { defineComponent } from 'vue';
import MagiciansPanelBody from './MagiciansPanelBody.vue';
import MagiciansPanelSection from './MagiciansPanelSection.vue';

const mounted = (template: string) =>
  mountSuspended(
    defineComponent({ components: { MagiciansPanelBody, MagiciansPanelSection }, template }),
  );

describe('MagiciansPanelBody', () => {
  it('holds its buttons in one row over what scrolls', async () => {
    const panel = await mounted(`
      <MagiciansPanelBody data-testid="fields">
        <template #buttons><button>New Style</button></template>
        <p>Rows</p>
      </MagiciansPanelBody>`);
    expect(panel.attributes('data-testid')).toBe('fields');
    const root: HTMLElement = panel.element;
    const [buttons, contents] = root.children;
    expect(buttons!.textContent).toBe('New Style');
    expect(buttons!.classList).not.toContain('overflow-auto');
    expect(contents!.textContent).toBe('Rows');
    expect(contents!.classList).toContain('overflow-auto');
    // Text for a screen reader alone is placed against what scrolls, so it never stretches the window.
    expect(contents!.classList).toContain('relative');
    panel.unmount();
  });

  it('holds its buttons under what scrolls, in the same row, where the app says so', async () => {
    const panel = await mounted(`
      <MagiciansPanelBody buttons-at="bottom">
        <template #buttons><button>New Text</button></template>
        <p>Rows</p>
      </MagiciansPanelBody>`);
    const root: HTMLElement = panel.element;
    expect([...root.children].map((each) => each.textContent)).toEqual(['Rows', 'New Text']);
    expect(root.lastElementChild!.classList).not.toContain('overflow-auto');
    panel.unmount();
  });

  it('has no row for buttons without any', async () => {
    const panel = await mounted('<MagiciansPanelBody><p>Rows</p></MagiciansPanelBody>');
    expect(panel.element.children).toHaveLength(1);
    panel.unmount();
  });

  it('says its one line while it is empty, in place of its contents', async () => {
    const panel = await mounted(`
      <MagiciansPanelBody empty="This project has no styles.">
        <template #buttons><button>New Style</button></template>
        <p>Rows</p>
      </MagiciansPanelBody>`);
    expect(panel.find('button').exists()).toBe(true);
    expect(panel.findAll('p').map((line) => line.text())).toEqual(['This project has no styles.']);
    panel.unmount();
  });
});

describe('MagiciansPanelSection', () => {
  it('takes its name from its heading, with its actions beside it', async () => {
    const panel = await mounted(`
      <MagiciansPanelSection heading="Saved Searches">
        <template #actions><button>Save Search…</button></template>
        <p>One</p>
      </MagiciansPanelSection>`);
    const heading = panel.get('h3');
    expect(heading.text()).toBe('Saved Searches');
    expect(panel.attributes('aria-labelledby')).toBe(heading.attributes('id'));
    expect(heading.element.nextElementSibling!.textContent).toBe('Save Search…');
    panel.unmount();
  });

  it('keeps the heading of a single row for a screen reader alone', async () => {
    const panel = await mounted(
      '<MagiciansPanelSection heading="Character Styles" single><p>One</p></MagiciansPanelSection>',
    );
    expect(panel.get('h3').classes()).toContain('sr-only');
    expect(panel.attributes('aria-labelledby')).toBe(panel.get('h3').attributes('id'));
    panel.unmount();
  });

  it('has no heading and no name where the panel gives none', async () => {
    const panel = await mounted('<MagiciansPanelSection><p>One</p></MagiciansPanelSection>');
    expect(panel.find('h3').exists()).toBe(false);
    expect(panel.attributes()).not.toHaveProperty('aria-labelledby');
    expect(panel.element.children).toHaveLength(1);
    panel.unmount();
  });
});
