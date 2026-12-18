import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';
import MagiciansPoppedBack from '../app/components/MagiciansPoppedBack.vue';
import MagiciansPoppedBar from '../app/components/MagiciansPoppedBar.vue';
import MagiciansPoppedPlaces from '../app/components/MagiciansPoppedPlaces.vue';

describe('the way back from a window of its own', () => {
  it('names where the panel goes back to, and asks for it to go back', async () => {
    const back = await mountSuspended(MagiciansPoppedBack, { props: { back: 'the side panel' } });
    expect(back.find('button').attributes()).toMatchObject({
      'aria-label': 'Move into Main Window',
      title: 'Move into Main Window: the side panel',
    });
    await back.find('button').trigger('click');
    expect(back.emitted('back')).toHaveLength(1);
  });

  it('stands alone at the end of a bar that drags the window', async () => {
    const bar = await mountSuspended(MagiciansPoppedBar, { props: { back: 'the binder' } });
    expect(bar.find('[data-testid=popped-bar]').classes()).toContain('window-bar');
    await bar.find('button').trigger('click');
    expect(bar.emitted('back')).toHaveLength(1);
  });
});

describe('MagiciansPoppedPlaces', () => {
  it('draws each panel into its own place, with its way back', async () => {
    const tree = document.createElement('div');
    const note = document.createElement('div');
    document.body.append(tree, note);
    const places = await mountSuspended(MagiciansPoppedPlaces, {
      props: {
        places: [
          { pane: 'tree', place: tree, back: 'the binder' },
          { pane: 'note', place: note, back: 'the bottom panel' },
        ],
      },
      slots: {
        default: ({ pane, back }: { pane: string; back: string }) => h('p', `${pane} → ${back}`),
      },
    });
    expect(tree.textContent).toBe('tree → the binder');
    expect(note.textContent).toBe('note → the bottom panel');
    places.unmount();
    expect(tree.textContent).toBe('');
    tree.remove();
    note.remove();
  });
});
