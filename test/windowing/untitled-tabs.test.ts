import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vite-plus/test';
import MagiciansPanelTabs from '../../app/components/MagiciansPanelTabs.vue';

describe("MagiciansPanelTabs' stand-in names", () => {
  it('shows a name that stands in for a title in grey italic, and tells a screen reader so', async () => {
    const wrapper = await mountSuspended(MagiciansPanelTabs, {
      props: {
        label: 'Open documents',
        active: 'named',
        tabs: [
          { id: 'named', title: 'Chapter One', closable: true },
          { id: 'stand-in', title: 'Untitled Document', untitled: true, closable: true },
          { id: 'waits', title: 'First line', untitled: true, refused: 'Reading the project.' },
          { id: 'kept', title: 'Second line', untitled: true },
        ],
      },
    });
    const told = (id: string) => {
      const tab = wrapper.find(`[data-panel-tab=${id}] [role=tab]`);
      return {
        look: tab.find('[data-slot=tab-name]').classes(),
        heard: tab.attributes('aria-description'),
        tooltip: tab.attributes('title'),
      };
    };
    expect(told('named').look).not.toContain('italic');
    expect(told('named').heard).toBe('Delete closes it.');
    expect(told('stand-in')).toEqual({
      look: expect.arrayContaining(['italic', 'text-muted']),
      heard: 'No title. Delete closes it.',
      tooltip: 'Untitled Document',
    });
    expect(told('waits').heard).toBe('No title. Reading the project.');
    expect(told('kept').heard).toBe('No title.');
    wrapper.unmount();
  });
});
