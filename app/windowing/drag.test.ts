// @vitest-environment node
import { describe, expect, it, vi } from 'vite-plus/test';
import { createDrag, describeDrop } from './drag.ts';
import type { DragHost, DropPicture } from './drag.ts';
import {
  activate,
  addPanel,
  allPanels,
  createLayout,
  find,
  groupsOf,
  movePanel,
  removePanel,
} from './layout.ts';
import type { Layout } from './layout.ts';
import { collapse } from './layout-fold.ts';
import { computeRects } from './layout-rects.ts';
import type { Room } from './layout-rects.ts';
import { BASE_REM, metrics } from './sizes.ts';
import type { DropHit } from './layout-drag.ts';

const box = { x: 0, y: 0, w: 1000, h: 700 };

function host(start: Layout = createLayout(['a', 'b'])) {
  let layout = start;
  const pictures: DropPicture[] = [];
  const fake: DragHost = {
    layout: () => layout,
    box: () => box,
    bars: () => new Set(),
    commit: (next) => {
      layout = next;
    },
    overlay: vi.fn<DragHost['overlay']>(),
    draw: (picture) => pictures.push(picture),
    title: (panel) => panel.toUpperCase(),
    carrying: vi.fn<DragHost['carrying']>(),
  };
  return { fake, pictures, layout: () => layout, drag: createDrag(fake) };
}

const columns = (ids: string[]) =>
  ids
    .slice(1)
    .reduce(
      (state, id) => movePanel(state, id, { kind: 'edge', side: 'right' }),
      createLayout(ids),
    );

/** A layout's top split's weights. */
const sizes = (state: Layout) => (state.root.type === 'split' ? state.root.sizes : []);

const rect = { x: 0, y: 0, w: 1, h: 1 };
const says = (target: DropHit['target'] | undefined) =>
  describeDrop(target && { target, rect }, (id) => `<${id}>`);

describe('describeDrop()', () => {
  it('says what letting go will do', () => {
    expect(says(undefined)).toBe('Stays where it was');
    expect(says({ kind: 'drawer', edge: 'bottom' })).toBe('Opens in the bottom drawer');
    expect(says({ kind: 'tab', groupId: 'g' })).toBe('Joins <g> as a tab');
    expect(says({ kind: 'split', groupId: 'g', side: 'top' })).toBe('Sits above <g>');
    expect(says({ kind: 'edge', side: 'left' })).toBe('Sits along the left of the window');
  });
});

const copied = (target: DropHit['target']) =>
  describeDrop({ target, rect }, (id) => `<${id}>`, true);

describe('describeDrop() for a copy', () => {
  it('says that the tab stays', () => {
    expect(copied({ kind: 'tab', groupId: 'g' })).toBe('A copy joins <g> as a tab');
    expect(copied({ kind: 'split', groupId: 'g', side: 'top' })).toBe('A copy sits above <g>');
  });
});

describe('createDrag() with several tabs', () => {
  it('lands them all in their order, and shows the one pressed', () => {
    const { drag, fake, pictures, layout } = host(createLayout(['a', 'b', 'c']));
    drag.start('a', 100, 15, ['a', 'c']);
    expect(fake.carrying).toHaveBeenCalledWith(['a', 'c']);
    drag.move(900, 350);
    expect(pictures.at(-1)).toMatchObject({ title: '2 tabs', says: 'Sits on the right of B' });
    drag.end(900, 350);
    expect(groupsOf(layout().root).map(({ panels, active }) => [panels, active])).toEqual([
      [['b'], 'b'],
      [['a', 'c'], 'a'],
    ]);
  });

  it('leaves a group that they fill as it was, and leaves out a tab that closed', () => {
    const { drag, fake, layout } = host(createLayout(['a', 'b', 'c']));
    drag.start('a', 100, 15, ['a', 'b', 'c']);
    drag.end(900, 350);
    expect(layout().root.type).toBe('group');
    drag.start('a', 100, 15, ['a', 'b']);
    fake.commit(removePanel(layout(), 'b'));
    drag.end(900, 350);
    expect(groupsOf(layout().root).map(({ panels }) => panels)).toEqual([['c'], ['a']]);
  });
});

describe('createDrag()', () => {
  const middleRight = { x: 900, y: 350 };

  it('shows the overlay and says where the panel will land before letting go', () => {
    const { drag, fake, pictures } = host();
    drag.start('b', 100, 15);
    drag.move(middleRight.x, middleRight.y);
    expect(fake.overlay).toHaveBeenCalledWith(true);
    expect(fake.carrying).toHaveBeenCalledWith(['b']);
    expect(pictures.at(-1)).toMatchObject({
      says: 'Sits on the right of A',
      title: 'B',
      pointer: middleRight,
    });
    expect(pictures.at(-1)?.rect).toBeDefined();
  });

  it('names the group of the carried tab by the tab that goes on in it', () => {
    const start = createLayout(['a', 'b']);
    const { drag, pictures } = host(activate(start, 'b'));
    drag.start('b', 100, 15);
    drag.move(middleRight.x, middleRight.y);
    expect(pictures.at(-1)?.says).toBe('Sits on the right of A');
  });

  it('lands among the tabs of a scrolled bar where the host draws them', () => {
    const { drag, fake, layout, pictures } = host(createLayout(['a', 'b', 'c']));
    const { strip, tabs } = computeRects(layout(), box).groups[0]!;
    const width = tabs[0]!.rect.w;
    // The bar is scrolled past its first tab.
    fake.drawn = (rects) => ({
      ...rects,
      groups: rects.groups.map((group) => ({
        ...group,
        tabs: group.tabs.map((tab) => ({ ...tab, rect: { ...tab.rect, x: tab.rect.x - width } })),
      })),
    });
    drag.start('c', strip.x + 1, strip.y + 5);
    expect(pictures.at(-1)!.marker!.x).toBeLessThan(width / 2);
    drag.end(strip.x + 1, strip.y + 5);
    expect(allPanels(layout())).toEqual(['a', 'c', 'b']);
  });

  it('names a group with nothing active as this panel', () => {
    const { drag, pictures } = host(
      movePanel(createLayout(['x']), 'x', { kind: 'drawer', edge: 'right' }),
    );
    drag.start('x', 300, 15);
    expect(pictures.at(-1)?.says).toBe('Joins this panel as a tab');
  });

  it('calls a panel it does not know by its title, and moves it on letting go', () => {
    const { drag, fake, layout } = host();
    drag.start('b', 100, 15);
    drag.end(middleRight.x, middleRight.y);
    expect(layout().root.type).toBe('split');
    expect(fake.overlay).toHaveBeenLastCalledWith(false);
    expect(fake.carrying).toHaveBeenLastCalledWith([]);
  });

  it('leaves everything where it was outside the panels, or cancelled', () => {
    const { drag, fake, layout } = host();
    const before = layout();
    drag.start('b', 100, 15);
    drag.end(-5, -5);
    expect(layout()).toBe(before);
    drag.start('b', 100, 15);
    drag.cancel();
    expect(layout()).toBe(before);
    expect(fake.overlay).toHaveBeenLastCalledWith(false);
  });

  it('ignores moves and ends with nothing carried', () => {
    const { drag, pictures, layout } = host();
    const before = layout();
    drag.move(1, 1);
    drag.end(1, 1);
    expect(pictures).toEqual([]);
    expect(layout()).toBe(before);
  });

  it('resizes from the state at the start, so it cannot drift', () => {
    const start = movePanel(createLayout(['a', 'b']), 'b', {
      kind: 'split',
      groupId: 'g1',
      side: 'right',
    });
    const { drag, layout } = host(start);
    const { id } = start.root;
    const width = () => computeRects(layout(), box).nodes.g1?.w;
    const before = width() ?? 0;
    drag.resizeStart(id, 0);
    for (const delta of [10, 30, 70, 50]) {
      drag.resizeMove(delta);
    }
    expect(width()).toBe(before + 50);
    drag.resizeEnd(false);
    drag.resizeMove(200);
    expect(width()).toBe(before + 50);
  });

  it('opens a folded panel by a drag of its edge, and puts back a cancelled one', () => {
    const start = movePanel(createLayout(['a', 'b']), 'b', {
      kind: 'split',
      groupId: 'g1',
      side: 'right',
    });
    const { drag, layout } = host(collapse(start, 'g1'));
    const folded = layout();
    const strips = () => computeRects(layout(), box).strips.length;
    // The keys pass over the folded panel, so with one open side they move nothing.
    drag.resizeBy(start.root.id, 0, 300);
    expect(layout()).toBe(folded);
    drag.resizeStart(start.root.id, 0);
    drag.resizeMove(300);
    expect(strips()).toBe(0);
    drag.resizeEnd(true);
    expect(layout()).toEqual(folded);
    // With nothing in hand, there is nothing to put back.
    const back = layout();
    drag.resizeEnd(true);
    expect(layout()).toBe(back);
  });

  it('moves a sash by each key from where it is', () => {
    const start = columns(['a', 'b']);
    const { drag, layout } = host(start);
    const width = () => computeRects(layout(), box).nodes.g1?.w ?? 0;
    const before = width();
    drag.resizeBy(start.root.id, 0, 16);
    drag.resizeBy(start.root.id, 0, 16);
    expect(width()).toBe(before + 32);
  });

  it('moves nothing, and puts nothing back, for a split that is not there', () => {
    const { drag, layout } = host();
    const before = layout();
    drag.resizeStart('nope', 0);
    drag.resizeMove(30);
    expect(layout()).toBe(before);
    drag.resizeEnd(true);
    expect(layout()).toEqual(before);
  });

  it('puts back the size of a drawer whose resize is cancelled', () => {
    const start = movePanel(createLayout(['a', 'b']), 'b', { kind: 'drawer', edge: 'right' });
    const { drag, layout } = host(start);
    drag.drawerStart('right');
    drag.drawerMove(40);
    drag.drawerEnd(true);
    expect(layout()).toEqual(start);
    drag.drawerEnd(true);
    expect(layout()).toEqual(start);
  });

  it('resizes a drawer from the size shown at the start', () => {
    const start = movePanel(createLayout(['a', 'b']), 'b', { kind: 'drawer', edge: 'right' });
    const { drag, layout } = host(start);
    drag.drawerStart('right');
    drag.drawerMove(40);
    drag.drawerMove(25);
    expect(layout().drawers.right.size).toBe(metrics.defaultDrawer + 25 / BASE_REM);
    drag.drawerEnd(false);
    drag.drawerMove(200);
    expect(layout().drawers.right.size).toBe(metrics.defaultDrawer + 25 / BASE_REM);
  });

  it('measures a bottom drawer by its height, and does nothing for one with no panels', () => {
    const start = movePanel(createLayout(['a', 'b']), 'b', { kind: 'drawer', edge: 'bottom' });
    const { drag, layout } = host(start);
    drag.drawerStart('left');
    drag.drawerMove(10);
    expect(layout()).toBe(start);
    drag.drawerStart('bottom');
    drag.drawerMove(10);
    expect(layout().drawers.bottom.size).toBe(metrics.defaultDrawer + 10 / BASE_REM);
  });

  describe('with the layout changing under it', () => {
    const popup = { kind: 'drawer', edge: 'right' } as const;

    it('does not bring back a panel closed during a drag', () => {
      const { drag, fake, layout } = host(createLayout(['a', 'b', 'c']));
      drag.start('b', 100, 15);
      fake.commit(removePanel(layout(), 'c'));
      drag.end(middleRight.x, middleRight.y);
      expect(allPanels(layout()).toSorted()).toEqual(['a', 'b']);
    });

    it('keeps a place for a panel opened during a drag', () => {
      const { drag, fake, layout } = host();
      drag.start('b', 100, 15);
      fake.commit(addPanel(layout(), 'p', popup));
      drag.end(middleRight.x, middleRight.y);
      expect(allPanels(layout())).toContain('p');
    });

    it('lets go of a panel that closed while carried, saying it stays', () => {
      const { drag, fake, layout, pictures } = host();
      drag.start('b', 100, 15);
      fake.commit(removePanel(layout(), 'b'));
      drag.move(middleRight.x, middleRight.y);
      expect(pictures.at(-1)?.says).toBe('Stays where it was');
      drag.end(middleRight.x, middleRight.y);
      expect(allPanels(layout())).toEqual(['a']);
    });

    it('drops on what is there now when the group under the pointer has gone', () => {
      const { drag, fake, layout } = host(columns(['a', 'b']));
      drag.start('a', 100, 15);
      drag.move(middleRight.x, middleRight.y);
      fake.commit(removePanel(layout(), 'b'));
      expect(() => drag.end(middleRight.x, middleRight.y)).not.toThrow();
      expect(allPanels(layout())).toEqual(['a']);
    });

    it('does not bring back a panel closed during a resize', () => {
      const start = columns(['a', 'b', 'c']);
      const { drag, fake, layout } = host(start);
      drag.resizeStart(start.root.id, 0);
      drag.resizeMove(10);
      fake.commit(removePanel(layout(), 'c'));
      drag.resizeMove(30);
      expect(allPanels(layout()).toSorted()).toEqual(['a', 'b']);
    });

    it('carries a resize on from where it had got to, opening nothing back up', () => {
      const start = addPanel(columns(['a', 'b']), 'c', popup);
      const { drag, fake, layout } = host(start);
      const width = () => computeRects(layout(), box).nodes.g1?.w ?? 0;
      const before = width();
      drag.resizeStart(start.root.id, 0);
      drag.resizeMove(10);
      fake.commit(addPanel(layout(), 'p', popup));
      drag.resizeMove(30);
      drag.resizeMove(50);
      expect(allPanels(layout())).toContain('p');
      expect(width()).toBe(before + 50);
    });

    it.each([
      ['before the first move', 0],
      ['between two moves', 1],
      ['after the last move', 2],
    ])('keeps a panel closed %s when the resize is cancelled, at the first sizes', (_, at) => {
      const start = columns(['a', 'b', 'c']);
      const { drag, fake, layout } = host(start);
      const close = () => fake.commit(removePanel(layout(), 'c'));
      const steps = [() => drag.resizeMove(10), () => drag.resizeMove(30)];
      steps.splice(at, 0, close);
      drag.resizeStart(start.root.id, 0);
      for (const step of steps) {
        step();
      }
      drag.resizeEnd(true);
      expect(layout()).toEqual(removePanel(start, 'c'));
    });

    it.each([
      ['before the first move', 0],
      ['between two moves', 1],
      ['after the last move', 2],
    ])('folds a panel again when a panel closes %s and the drag is cancelled', (_, at) => {
      const start = collapse(columns(['a', 'b', 'c']), 'g1');
      const { drag, fake, layout } = host(start);
      const close = () => fake.commit(removePanel(layout(), 'c'));
      const steps = [() => drag.resizeMove(300), () => drag.resizeMove(320)];
      steps.splice(at, 0, close);
      drag.resizeStart(start.root.id, 0);
      for (const step of steps) {
        step();
      }
      expect(computeRects(layout(), box).strips).toEqual([]);
      drag.resizeEnd(true);
      expect(layout()).toEqual(removePanel(start, 'c'));
    });

    it('folds a panel again when its split goes in the middle of a cancelled drag', () => {
      const wide = columns(['a', 'b']);
      const stacked = movePanel(addPanel(wide, 'c', { kind: 'tab', groupId: 'g1' }), 'c', {
        kind: 'split',
        groupId: 'g1',
        side: 'bottom',
      });
      const start = collapse(stacked, 'g1');
      const splitId = find(start, 'g1')!.parent!.id;
      const { drag, fake, layout } = host(start);
      drag.resizeStart(splitId, 0);
      drag.resizeMove(300);
      expect(find(layout(), 'g1')!.node.collapsed).toBe(false);
      fake.commit(removePanel(layout(), 'c'));
      expect(find(layout(), splitId)).toBeUndefined();
      drag.resizeEnd(true);
      expect(layout()).toEqual(removePanel(start, 'c'));
    });

    it('leaves the last panel open when the others close in a cancelled drag', () => {
      const start = collapse(columns(['a', 'b']), 'g1');
      const { drag, fake, layout } = host(start);
      drag.resizeStart(start.root.id, 0);
      drag.resizeMove(300);
      fake.commit(removePanel(layout(), 'b'));
      drag.resizeEnd(true);
      expect(layout()).toEqual(removePanel(start, 'b'));
    });

    it('keeps a panel opened during a drawer resize', () => {
      const start = movePanel(createLayout(['a', 'b']), 'b', popup);
      const { drag, fake, layout } = host(start);
      drag.drawerStart('right');
      fake.commit(addPanel(layout(), 'p', popup));
      drag.drawerMove(25);
      expect(allPanels(layout())).toContain('p');
      expect(layout().drawers.right.size).toBe(metrics.defaultDrawer + 25 / BASE_REM);
    });
  });
});

describe('a frame that lets a panel land on less than everywhere', () => {
  it('takes no drawer at the window’s edge, and refuses what its rules refuse', () => {
    const { drag, fake, layout, pictures } = host(columns(['a', 'b']));
    fake.rules = (panel) => ({
      drawers: false,
      accepts: (target) => panel !== 'b' || target.kind !== 'tab',
    });
    const before = layout();
    drag.start('b', 100, 15);
    drag.move(2, 350);
    expect(pictures.at(-1)?.says).not.toMatch(/drawer/);
    drag.move(250, 350);
    expect(pictures.at(-1)?.says).toBe('Stays where it was');
    drag.end(250, 350);
    expect(layout()).toBe(before);
    drag.start('b', 100, 15);
    drag.end(60, 350);
    expect(layout()).not.toBe(before);
    expect(layout().drawers.left.panels).toEqual([]);
  });

  it('resizes and lands as the frame draws for want of room, with its kept group folded last', () => {
    // Seven panels have no room at 1000 pixels: the frame folds two, the last unless the person keeps one.
    const start = columns(['a', 'b', 'c', 'd', 'e', 'f', 'g']);
    const ids = start.root.type === 'split' ? start.root.children.map(({ id }) => id) : [];
    const edgeMoved = (room?: Room, delta = 30) => {
      const { drag, fake, layout } = host(start);
      if (room) {
        fake.fit = () => ({ room });
      }
      drag.start('a', 10, 10);
      drag.move(500, 300);
      // Let go off the window: nothing moves.
      drag.end(-5, -5);
      drag.resizeBy(start.root.id, 3, delta);
      return sizes(layout());
    };
    // The edge between the fourth and fifth moves while the last two fold.
    expect(edgeMoved()).not.toEqual(sizes(start));
    // Keeping the last folds the fifth and sixth. The edge beside them gives the fourth room from
    // the last, the nearest open one past them, and the folded ones keep their weight.
    const keep = { keep: ids[6] };
    const [still, moved] = [edgeMoved(keep, 0), edgeMoved(keep)];
    const changed = moved.map((size, i) => Math.sign(Math.round((size - still[i]!) * 1e6)));
    expect(changed).toEqual([0, 0, 0, 1, 0, 0, -1]);
  });

  it('resizes by the rem the frame draws at, so a group stops at its least in rem', () => {
    const start = columns(['a', 'b']);
    const { drag, fake, layout } = host(start);
    fake.fit = () => ({ rem: 20 });
    drag.resizeStart(start.root.id, 0);
    drag.resizeMove(-5000);
    expect(computeRects(layout(), box, { rem: 20 }).nodes.g1?.w).toBe(metrics.least * 20);
  });
});
