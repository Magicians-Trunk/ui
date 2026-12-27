import { mountSuspended } from '@nuxt/test-utils/runtime';
import { UTabs } from '#components';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, reactive, shallowRef } from 'vue';
import type { ComponentPublicInstance, MaybeRefOrGetter } from 'vue';
import MagiciansPanelTabs from '../windowing/MagiciansPanelTabs.vue';
import MagiciansSelect from '../select/MagiciansSelect.vue';
import MagiciansTooltip from './MagiciansTooltip.vue';
import { useMagiciansUnavailable, useMagiciansUnavailableTabs } from './useMagiciansUnavailable.ts';
import { CURSOR_HEIGHT, tooltipAt, tooltipGap } from './place.ts';
import { TOOLTIP_DELAY_MS } from './useTooltip.ts';
import type { TooltipGroupChoice, TooltipGroups } from './useTooltip.ts';
import { pass } from '../../test/clock.ts';
import { cutOff } from '../../test/cut-off.ts';
import { mountInApp } from '../../test/in-app.ts';
import { BASE_REM } from '../windowing/sizes.ts';
import { asForeign } from '../../test/other-window.ts';

const TOOLTIP_GAP = tooltipGap(BASE_REM);
/** The most that the faked clock takes to reach the next frame. */
const FRAME_MS = 16;

const tooltip = () => document.body.querySelector<HTMLElement>('[data-testid=tooltip]');

const pointerOver = (element: Element | null) =>
  element?.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
const pointerOut = (element: Element | null) =>
  element?.dispatchEvent(new PointerEvent('pointerout', { bubbles: true }));

/** The pointer going from one thing into another. */
async function leaves(from: Element, into: Element) {
  from.dispatchEvent(new PointerEvent('pointerout', { bubbles: true, relatedTarget: into }));
  await pass();
}

/** Controls of a test's own, put on the page beside the tooltip. */
function placed(html: string) {
  const holder = document.createElement('div');
  holder.innerHTML = html;
  document.body.append(holder);
  return holder;
}

/** What each test mounted, taken away after it. */
const pages: { unmount(): void }[] = [];
async function mounted(textSize?: string, groups?: MaybeRefOrGetter<TooltipGroups>) {
  const page = await mountInApp(MagiciansTooltip, { props: { textSize, groups } });
  pages.push(page);
  return page;
}

/** A turn of the wheel as browsers have it, which is a mouse event. The test page's is none. */
class TurnedWheel extends MouseEvent {
  static readonly DOM_DELTA_LINE = 1;
  static readonly DOM_DELTA_PAGE = 2;
  readonly deltaX: number;
  readonly deltaY: number;
  readonly deltaMode: number;
  constructor(type: string, by: WheelEventInit) {
    super(type, by);
    this.deltaX = by.deltaX ?? 0;
    this.deltaY = by.deltaY ?? 0;
    this.deltaMode = by.deltaMode ?? 0;
  }
}

/** Lets a box scroll down by `room` pixels at most, as a real one stops at its end. */
function scrolls(box: Element, room: number) {
  box.scrollBy = vi.fn<(by?: ScrollToOptions | number) => void>((by) => {
    const { top = 0, left = 0 } = Object(by);
    box.scrollTop = Math.min(room, Math.max(0, box.scrollTop + top));
    box.scrollLeft = Math.min(room, Math.max(0, box.scrollLeft + left));
  });
}

/** A list in a page, with a tooltip over one of its rows, and where each of them scrolls to. */
async function covered() {
  await mounted();
  const holder = placed(
    '<div id="outer" style="overflow-y: scroll"><ul style="overflow-y: auto">' +
      '<li style="overflow: hidden"><button class="truncate" title="Opens it">A row</button>' +
      '</li></ul></div>',
  );
  cutOff(holder.querySelector('button')!);
  const [row, list, outer] = ['li', 'ul', '#outer'].map((each) =>
    holder.querySelector<HTMLElement>(each)!,
  );
  scrolls(row!, 500);
  scrolls(list!, 50);
  scrolls(outer!, 500);
  scrolls(document.documentElement, 500);
  pointerOver(holder.querySelector('button'));
  await pass(TOOLTIP_DELAY_MS);
  const bubble = tooltip()!;
  document.elementsFromPoint = () => [
    bubble.querySelector('span')!,
    bubble,
    row!,
    list!,
    outer!,
    document.documentElement,
  ];
  /** Turns the wheel on the tooltip, and says whether the browser may act on it too. */
  const wheel = (by: WheelEventInit) =>
    bubble.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, ...by }));
  return { row: row!, list: list!, outer: outer!, wheel };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  for (const page of pages.splice(0)) {
    page.unmount();
  }
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('the tooltip', () => {
  it('shows after a rest, keeps the title for assistive technology, and puts it back', async () => {
    await mounted();
    const holder = placed('<button title="Adds a project">Add</button>');
    const add = holder.querySelector('button')!;
    pointerOver(add);
    await pass(TOOLTIP_DELAY_MS / 2);
    expect(tooltip()).toBeNull();
    expect(add.getAttribute('title')).toBe('');
    expect(add.dataset.heldTitle).toBe('Adds a project');
    await pass(TOOLTIP_DELAY_MS);
    expect(tooltip()!.textContent).toBe('Adds a project');
    expect(add.getAttribute('aria-describedby')).toBe(tooltip()!.id);
    pointerOut(add);
    await pass();
    expect(add.title).toBe('Adds a project');
    expect(add.dataset.heldTitle).toBeUndefined();
    expect(add.hasAttribute('aria-describedby')).toBe(false);
  });

  it('shows nothing while a tab is carried, and closes one that showed as the carry moves', async () => {
    await mounted();
    const add = placed('<button title="Adds a project">Add</button>').querySelector('button')!;
    pointerOver(add);
    await pass(TOOLTIP_DELAY_MS);
    expect(tooltip()).not.toBeNull();
    document.documentElement.dataset.carrying = '';
    add.dispatchEvent(new PointerEvent('pointermove', { bubbles: true }));
    await pass();
    expect(tooltip()).toBeNull();
    pointerOut(add);
    pointerOver(add);
    await pass(TOOLTIP_DELAY_MS);
    expect(tooltip()).toBeNull();
    delete document.documentElement.dataset.carrying;
  });

  it.each([undefined, '0.875rem', '1.25rem'])(
    'is sized by the text it sits beside, %s',
    async (textSize) => {
      await mounted(textSize);
      pointerOver(placed('<button title="Said">x</button>').querySelector('button'));
      await pass(TOOLTIP_DELAY_MS);
      expect(tooltip()!.style.fontSize).toBe(`calc(${textSize ?? '1rem'} * 0.8125)`);
    },
  );

  it('shows on reaching a control by the keyboard, and never empties its title there', async () => {
    await mounted();
    const choose = placed('<button title="Chooses it">c</button>').querySelector('button')!;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    choose.focus();
    await pass(TOOLTIP_DELAY_MS);
    expect(tooltip()!.textContent).toBe('Chooses it');
    expect(choose.title).toBe('Chooses it');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await pass();
    expect(tooltip()).toBeNull();
  });

  it("is the pointer's once the pointer rests on the control the keyboard reached", async () => {
    await mounted();
    const holder = placed(
      '<button title="Closes it">x</button><button title="Denies it">d</button>',
    );
    const [close, deny] = holder.querySelectorAll('button');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    close!.focus();
    await pass(TOOLTIP_DELAY_MS);
    pointerOver(close!);
    await pass();
    expect(close!.getAttribute('title')).toBe('');
    expect(tooltip()!.textContent).toBe('Closes it');
    await leaves(close!, document.body);
    expect(tooltip()).toBeNull();
    expect(close!.title).toBe('Closes it');
    pointerOver(deny!);
    await pass(TOOLTIP_DELAY_MS);
    expect(tooltip()!.textContent).toBe('Denies it');
    expect(close!.title).toBe('Closes it');
  });

  it('follows a title the page changes while it shows, and goes when the title does', async () => {
    await mounted();
    const choose = placed('<button title="First">c</button>').querySelector('button')!;
    pointerOver(choose);
    await pass(TOOLTIP_DELAY_MS);
    choose.setAttribute('title', 'Something else now.');
    await pass();
    expect(tooltip()!.textContent).toBe('Something else now.');
    expect(choose.getAttribute('title')).toBe('');
    choose.removeAttribute('title');
    await pass();
    expect(tooltip()).toBeNull();
    expect(choose.hasAttribute('title')).toBe(false);
  });

  it('moves straight on to the next control the pointer rests on', async () => {
    await mounted();
    const [first, second] = placed(
      '<button title="One">1</button><button title="Two">2</button>',
    ).querySelectorAll('button');
    pointerOver(first!);
    await pass(TOOLTIP_DELAY_MS);
    pointerOver(second!);
    await pass();
    expect(tooltip()!.textContent).toBe('Two');
    expect(first!.title).toBe('One');
  });

  it('stops hearing the page once it is gone', async () => {
    await mounted();
    pages.pop()!.unmount();
    const control = placed('<button title="Said">x</button>').querySelector('button')!;
    pointerOver(control);
    await pass(TOOLTIP_DELAY_MS);
    expect(control.title).toBe('Said');
  });
});

/** Where the tooltip's box went. */
const tooltipBox = () => tooltip()!.parentElement!.style;

/** A control at 200, 100, 80 wide and 30 high, as the page would lay it out. */
function laidOutControl() {
  const add = placed('<button title="Adds a project">Add</button>').querySelector('button')!;
  vi.spyOn(add, 'getBoundingClientRect').mockReturnValue(new DOMRect(200, 100, 80, 30));
  return add;
}

describe('where the tooltip shows', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sits at the pointer as it was when the delay ended, and stays there', async () => {
    await mounted();
    const add = laidOutControl();
    add.dispatchEvent(
      new PointerEvent('pointerover', { bubbles: true, clientX: 210, clientY: 105 }),
    );
    add.dispatchEvent(
      new PointerEvent('pointermove', { bubbles: true, clientX: 230, clientY: 110 }),
    );
    await pass(TOOLTIP_DELAY_MS);
    expect([tooltipBox().left, tooltipBox().top]).toStrictEqual([
      `${230 + TOOLTIP_GAP}px`,
      `${110 + CURSOR_HEIGHT + TOOLTIP_GAP}px`,
    ]);
    add.dispatchEvent(
      new PointerEvent('pointermove', { bubbles: true, clientX: 260, clientY: 120 }),
    );
    await pass();
    expect(tooltipBox().left).toBe(`${230 + TOOLTIP_GAP}px`);
  });

  it('flips above and left of the pointer at the corner of the window', async () => {
    await mounted();
    const add = laidOutControl();
    const [x, y] = [globalThis.innerWidth - 2, globalThis.innerHeight - 2];
    add.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, clientX: x, clientY: y }));
    await pass(TOOLTIP_DELAY_MS);
    // The box measures as nothing wide here, so it ends just short of the hot spot.
    expect([tooltipBox().left, tooltipBox().top]).toStrictEqual([
      `${x - TOOLTIP_GAP}px`,
      `${y - TOOLTIP_GAP}px`,
    ]);
  });

  it('stays beside its control for the keyboard, which has no pointer', async () => {
    await mounted();
    const add = laidOutControl();
    add.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 10, clientY: 10 }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    add.focus();
    await pass(TOOLTIP_DELAY_MS);
    expect([tooltipBox().left, tooltipBox().top]).toStrictEqual([
      '240px',
      `${130 + TOOLTIP_GAP}px`,
    ]);
  });
});

describe('the tooltip, for every way in and out', () => {
  it('stays while the pointer moves inside the control, and goes on leaving or scrolling', async () => {
    await mounted();
    const holder = placed('<button title="Does a thing"><span>inside</span></button>');
    const control = holder.querySelector('button')!;
    pointerOver(control);
    await pass(TOOLTIP_DELAY_MS);
    control.dispatchEvent(
      new PointerEvent('pointerout', {
        bubbles: true,
        relatedTarget: holder.querySelector('span'),
      }),
    );
    await pass();
    expect(tooltip()!.textContent).toBe('Does a thing');
    document.dispatchEvent(new Event('scroll'));
    await pass();
    expect(tooltip()).toBeNull();
    expect(control.title).toBe('Does a thing');
  });

  it('stays while the pointer is on the tooltip itself, and goes on leaving both', async () => {
    await mounted();
    const holder = placed('<button title="Does a thing">x</button><p>elsewhere</p>');
    const control = holder.querySelector('button')!;
    const elsewhere = holder.querySelector('p')!;
    pointerOver(control);
    await pass(TOOLTIP_DELAY_MS);
    // The page's tooltip takes the pointer, across the gap from its control too.
    expect([...tooltip()!.classList]).toEqual(
      expect.arrayContaining(['pointer-events-auto', 'relative', 'before:bottom-full']),
    );
    await leaves(control, tooltip()!);
    pointerOver(tooltip());
    await pass();
    expect(tooltip()!.textContent).toBe('Does a thing');
    expect(control.title).toBe('');
    await leaves(tooltip()!, control);
    expect(tooltip()!.textContent).toBe('Does a thing');
    await leaves(control, tooltip()!);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await pass();
    expect(tooltip()).toBeNull();
    expect(control.title).toBe('Does a thing');
    pointerOver(control);
    await pass(TOOLTIP_DELAY_MS);
    await leaves(control, tooltip()!);
    await leaves(tooltip()!, elsewhere);
    expect(tooltip()).toBeNull();
    expect(control.title).toBe('Does a thing');
    pointerOver(control);
    await pass(TOOLTIP_DELAY_MS);
    await leaves(control, elsewhere);
    expect(tooltip()).toBeNull();
  });

  describe('under the wheel', () => {
    beforeEach(() => {
      vi.stubGlobal('WheelEvent', TurnedWheel);
    });

    afterEach(() => {
      vi.unstubAllGlobals();
      Reflect.deleteProperty(document, 'elementsFromPoint');
      Reflect.deleteProperty(document.documentElement, 'scrollBy');
      document.documentElement.scrollTop = 0;
      document.documentElement.scrollLeft = 0;
      document.documentElement.style.overflowX = '';
      document.body.style.overflowX = '';
    });

    it('scrolls the list that it covers, and then what holds the list', async () => {
      const { row, list, outer, wheel } = await covered();
      expect(wheel({ deltaY: 50 })).toBe(false);
      expect([row.scrollTop, list.scrollTop, outer.scrollTop]).toEqual([0, 50, 0]);
      wheel({ deltaY: 30 });
      expect([row.scrollTop, list.scrollTop, outer.scrollTop]).toEqual([0, 50, 30]);
    });

    it('scrolls the page where nothing else scrolls that way', async () => {
      const { list, outer, wheel } = await covered();
      wheel({ deltaX: 20 });
      expect([list.scrollLeft, outer.scrollLeft]).toEqual([0, 0]);
      expect(document.documentElement.scrollLeft).toBe(20);
    });

    it('gives the wheel to what is under it, which may use it for itself', async () => {
      const { row, list, wheel } = await covered();
      const heard = vi.fn<(event: WheelEvent) => void>((event) => event.preventDefault());
      row.addEventListener('wheel', heard);
      expect(wheel({ deltaY: 50, clientX: 7 })).toBe(false);
      expect(heard.mock.lastCall![0]).toMatchObject({ deltaY: 50, clientX: 7 });
      expect(list.scrollTop).toBe(0);
      // What it covers has moved by its own means, with no scroll for the page to hear.
      await pass();
      expect(tooltip()).toBeNull();
    });

    it.each([
      ['html', 'hidden'],
      ['html', 'clip'],
      ['body', 'hidden'],
      ['body', 'clip'],
    ] as const)('leaves the page where it is while its %s is %s', async (locked, overflow) => {
      const { wheel } = await covered();
      const box = locked === 'html' ? document.documentElement : document.body;
      box.style.overflowX = overflow;
      wheel({ deltaX: 20 });
      expect(document.documentElement.scrollLeft).toBe(0);
    });

    it.each(['contain', 'none'])(
      'goes no further than a box whose overscroll is %s',
      async (is) => {
        const { list, outer, wheel } = await covered();
        list.style.setProperty('overscroll-behavior-y', is);
        wheel({ deltaY: 50 });
        wheel({ deltaY: 30 });
        expect([list.scrollTop, outer.scrollTop]).toEqual([50, 0]);
      },
    );

    it('goes past a box that asks for the same and scrolls nothing', async () => {
      const { row, outer, list, wheel } = await covered();
      list.style.overflowY = 'visible';
      list.style.setProperty('overscroll-behavior-y', 'contain');
      row.style.overflowY = 'visible';
      wheel({ deltaY: 30 });
      expect(outer.scrollTop).toBe(30);
    });

    it('scrolls by lines and by pages where the wheel turns in them', async () => {
      const { list, outer, wheel } = await covered();
      list.style.lineHeight = '18px';
      wheel({ deltaY: 2, deltaMode: WheelEvent.DOM_DELTA_LINE });
      expect(list.scrollTop).toBe(36);
      list.scrollTop = 0;
      list.style.lineHeight = 'normal';
      list.style.fontSize = '10px';
      wheel({ deltaY: 2, deltaMode: WheelEvent.DOM_DELTA_LINE });
      expect(list.scrollTop).toBe(24);
      list.style.overflowY = 'visible';
      Object.defineProperty(outer, 'clientHeight', { value: 200 });
      Object.defineProperty(outer, 'clientWidth', { value: 90 });
      wheel({ deltaY: 1, deltaMode: WheelEvent.DOM_DELTA_PAGE });
      expect(outer.scrollTop).toBe(200);
      outer.style.overflowX = 'auto';
      wheel({ deltaX: 1, deltaMode: WheelEvent.DOM_DELTA_PAGE });
      expect(outer.scrollLeft).toBe(90);
    });

    it('lets what holds the page hear each turn once', async () => {
      const { wheel } = await covered();
      const heard = vi.fn<(event: Event) => void>();
      const stops = [document.body, document, window].flatMap((at) =>
        [true, false].map((capture) => {
          at.addEventListener('wheel', heard, capture);
          return () => at.removeEventListener('wheel', heard, capture);
        }),
      );
      wheel({ deltaY: 10 });
      expect(heard).toHaveBeenCalledTimes(stops.length);
      for (const stop of stops) {
        stop();
      }
    });

    it('leaves a turn elsewhere on the page alone, and every turn once the tooltip is gone', async () => {
      const { list, outer, wheel } = await covered();
      const turn = { bubbles: true, cancelable: true, deltaY: 10 };
      expect(outer.dispatchEvent(new WheelEvent('wheel', turn))).toBe(true);
      expect(outer.scrollTop).toBe(0);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      await pass();
      expect(wheel(turn)).toBe(true);
      expect(list.scrollTop).toBe(0);
    });

    it('leaves a zoom to the browser', async () => {
      const { list, wheel } = await covered();
      expect(wheel({ deltaY: 50, ctrlKey: true })).toBe(true);
      expect(list.scrollTop).toBe(0);
    });
  });

  it('shows nothing for a control taken away before its delay', async () => {
    await mounted();
    const holder = placed('<button title="Soon gone">x</button>');
    pointerOver(holder.querySelector('button'));
    holder.remove();
    await pass(TOOLTIP_DELAY_MS);
    expect(tooltip()).toBeNull();
  });

  it('goes once its control leaves the page, and not as something else does', async () => {
    await mounted();
    const holder = placed('<button title="Closes it">x</button><p>Other</p>');
    pointerOver(holder.querySelector('button'));
    await pass(TOOLTIP_DELAY_MS);
    holder.querySelector('p')!.remove();
    await pass();
    expect(tooltip()!.textContent).toBe('Closes it');
    holder.remove();
    await pass();
    expect(tooltip()).toBeNull();
  });

  it('goes once the label that says it leaves the page, though its control stays', async () => {
    await mounted();
    const holder = placed(
      '<input id="one" type="radio" /><label for="one" title="Said">One</label>',
    );
    pointerOver(holder.querySelector('input'));
    await pass(TOOLTIP_DELAY_MS);
    expect(tooltip()!.textContent).toBe('Said');
    holder.querySelector('label')!.remove();
    await pass();
    expect(tooltip()).toBeNull();
  });

  it('goes when the page empties the title, and when the keyboard leaves', async () => {
    await mounted();
    const [first, second] = placed(
      '<button title="Said">x</button><button title="Next">y</button>',
    ).querySelectorAll('button');
    pointerOver(first!);
    await pass(TOOLTIP_DELAY_MS);
    first!.setAttribute('title', 'Said');
    first!.setAttribute('title', '');
    await pass();
    expect(tooltip()!.textContent).toBe('Said');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    second!.focus();
    await pass(TOOLTIP_DELAY_MS);
    expect(tooltip()!.textContent).toBe('Next');
    second!.setAttribute('title', 'Next again');
    await pass();
    expect(tooltip()!.textContent).toBe('Next again');
    expect(second!.title).toBe('Next again');
    second!.setAttribute('title', '');
    await pass();
    expect(tooltip()).toBeNull();
    expect(second!.dataset.heldTitle).toBeUndefined();
    second!.setAttribute('title', 'Back');
    second!.focus();
    second!.blur();
    first!.focus();
    await pass(TOOLTIP_DELAY_MS);
    first!.blur();
    await pass();
    expect(tooltip()).toBeNull();
  });

  it("takes a radio's or a checkbox's from its label, and a tab's from what it shows", () => {
    const holder = placed(
      '<button id="pick" role="radio"></button><label for="pick"><span title="Pick it">Pick</span></label>' +
        '<label><button role="checkbox"></button><span title="Tick it">Tick</span></label>' +
        '<button role="tab"><span title="Show it">Tab</span></button><button>plain</button>',
    );
    const [radio, box, tab, plain] = holder.querySelectorAll('button');
    expect(tooltipAt(radio!)?.told.textContent).toBe('Pick');
    expect(tooltipAt(holder.querySelector('label'))?.anchor).toBe(radio);
    expect(tooltipAt(box!)?.told.textContent).toBe('Tick');
    expect(tooltipAt(tab!)?.anchor).toBe(tab);
    expect(tooltipAt(tab!.firstElementChild)?.anchor).toBe(tab);
    expect(tooltipAt(plain!)).toBeUndefined();
    expect(tooltipAt(holder)).toBeUndefined();
    expect(tooltipAt(null)).toBeUndefined();
  });

  it('takes none from a control inside what holds controls, such as a dialog or a group', () => {
    const holder = placed(
      '<div role="dialog"><button title="Closes it">x</button><p>words</p>' +
        '<div role="group"><button title="Approves it">a</button> <button title="Denies it">d</button></div></div>',
    );
    const dialog = holder.querySelector<HTMLElement>('[role=dialog]')!;
    const group = holder.querySelector<HTMLElement>('[role=group]')!;
    expect(tooltipAt(dialog)).toBeUndefined();
    expect(tooltipAt(dialog.querySelector('p'))).toBeUndefined();
    expect(tooltipAt(group)).toBeUndefined();
    expect(tooltipAt(group.querySelectorAll('button')[1]!)?.told.title).toBe('Denies it');
  });
});

describe('the tooltip, for what it leaves alone', () => {
  it('shows nothing for what says nothing, and keeps to what holds it', async () => {
    await mounted();
    const holder = placed(
      '<p>words</p><button title="Pointed at"><span>in</span></button><button title="Reached">k</button>',
    );
    const [pointed, reached] = holder.querySelectorAll('button');
    pointerOver(holder.querySelector('p'));
    pointerOut(holder.querySelector('p'));
    await pass(TOOLTIP_DELAY_MS);
    expect(tooltip()).toBeNull();
    pointerOver(pointed!);
    await pass(TOOLTIP_DELAY_MS);
    pointerOver(holder.querySelector('span'));
    reached!.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    await pass();
    expect(tooltip()!.textContent).toBe('Pointed at');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    reached!.focus();
    await pass(TOOLTIP_DELAY_MS);
    pointerOut(reached!);
    await pass();
    expect(tooltip()!.textContent).toBe('Reached');
  });

  it('shows nothing on a click that focuses, nor for the keyboard on what says nothing', async () => {
    await mounted();
    const [clicked, plain] = placed(
      '<button title="Clicked">c</button><button>plain</button>',
    ).querySelectorAll('button');
    clicked!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    clicked!.focus();
    await pass(TOOLTIP_DELAY_MS);
    expect(tooltip()).toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    plain!.focus();
    await pass(TOOLTIP_DELAY_MS);
    expect(tooltip()).toBeNull();
  });
});

/** A page that drops presses on unavailable controls, with a row of tabs given reasons. */
const Guarded = defineComponent({
  props: {
    reasons: { type: Array<string | undefined>, required: true },
    shown: { type: Boolean, default: true },
  },
  setup(props) {
    useMagiciansUnavailable();
    const row = shallowRef<ComponentPublicInstance | null>(null);
    useMagiciansUnavailableTabs(row, () => props.reasons);
    const Row = defineComponent({
      setup: () => () =>
        h('div', [h('button', { role: 'tab' }, 'One'), h('button', { role: 'tab' }, 'Two')]),
    });
    return () => (props.shown ? h(Row, { ref: row }) : h('div'));
  },
});

/** A key pressed on a control. */
const key = (control: Element, name: string) =>
  control.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));

describe('a control that cannot be used', () => {
  it('hears no press, and lets focus move on', async () => {
    pages.push(await mountSuspended(Guarded, { props: { reasons: [] }, attachTo: document.body }));
    const [menu, plain, live, select] = placed(
      '<button aria-disabled="true" aria-haspopup="menu">menu</button>' +
        '<button aria-disabled="true">plain</button><button>live</button>' +
        '<button aria-disabled="true" role="combobox">select</button>',
    ).querySelectorAll('button');
    const heard: string[] = [];
    for (const control of [menu, plain, live, select]) {
      for (const type of ['click', 'pointerdown', 'pointerup', 'keydown']) {
        control!.addEventListener(type, (event) =>
          heard.push(
            `${control!.textContent} ${type} ${event instanceof KeyboardEvent ? event.key : ''}`,
          ),
        );
      }
    }
    menu!.click();
    menu!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    key(menu!, 'Enter');
    key(menu!, 'ArrowDown');
    key(menu!, 'Tab');
    key(plain!, ' ');
    key(plain!, 'ArrowDown');
    live!.click();
    key(select!, 'ArrowDown');
    select!.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    expect(heard).toStrictEqual(['menu keydown Tab', 'plain keydown ArrowDown', 'live click ']);
  });

  it('leaves what is inside an unavailable card working', async () => {
    pages.push(await mountSuspended(Guarded, { props: { reasons: [] }, attachTo: document.body }));
    const card = placed(
      '<div aria-disabled="true" tabindex="0"><button>Open its issue</button></div>',
    );
    const clicked = vi.fn<() => void>();
    card.querySelector('button')!.addEventListener('click', clicked);
    card.querySelector('button')!.click();
    expect(clicked).toHaveBeenCalledOnce();
  });

  it('is heard again once the page is gone', async () => {
    const page = await mountSuspended(Guarded, { props: { reasons: [] }, attachTo: document.body });
    page.unmount();
    const control = placed('<button aria-disabled="true">x</button>').querySelector('button')!;
    const clicked = vi.fn<() => void>();
    control.addEventListener('click', clicked);
    control.click();
    expect(clicked).toHaveBeenCalledOnce();
  });

  it('marks each tab unavailable while it has a reason', async () => {
    const page = await mountSuspended(Guarded, {
      props: { reasons: [undefined, 'Needs a project.'] },
      attachTo: document.body,
    });
    pages.push(page);
    const tabs = () => page.findAll('[role=tab]').map((tab) => tab.attributes('aria-disabled'));
    expect(tabs()).toStrictEqual(['false', 'true']);
    await page.setProps({ reasons: ['Not yet.', undefined] });
    await nextTick();
    expect(tabs()).toStrictEqual(['true', 'false']);
  });

  it('marks the tabs once their row is drawn', async () => {
    const page = await mountSuspended(Guarded, {
      props: { reasons: ['Not yet.', undefined], shown: false },
      attachTo: document.body,
    });
    pages.push(page);
    expect(page.findAll('[role=tab]')).toHaveLength(0);
    await page.setProps({ shown: true });
    await nextTick();
    expect(page.findAll('[role=tab]').map((tab) => tab.attributes('aria-disabled'))).toStrictEqual([
      'true',
      'false',
    ]);
  });
});

/** The tooltip that shows after a rest on a control, if any, with the control let go after. */
async function restOn(control: HTMLElement) {
  pointerOver(control);
  await pass(TOOLTIP_DELAY_MS);
  const shown = tooltip()?.textContent;
  pointerOut(control);
  await pass(TOOLTIP_DELAY_MS);
  return shown;
}

describe('tooltips by group', () => {
  it('shows every tooltip of a page with no groups, and of an area in no named group', async () => {
    await mounted();
    const [inGroup, alone] = placed(
      '<div data-tooltip-group="list"><button title="Opens it">Open</button></div>' +
        '<button title="Adds one">Add</button>',
    ).querySelectorAll('button');
    expect(await restOn(inGroup!)).toBe('Opens it');
    expect(await restOn(alone!)).toBe('Adds one');
    for (const page of pages.splice(0)) {
      page.unmount();
    }
    await mounted(undefined, { list: { shown: true, hideIcons: false } });
    expect(await restOn(inGroup!)).toBe('Opens it');
    expect(await restOn(alone!)).toBe('Adds one');
  });

  it("keeps a group that is off to itself, and the system's tooltip away with it", async () => {
    const groups = reactive({ list: { shown: false, hideIcons: false } });
    await mounted(undefined, groups);
    const [open, other] = placed(
      '<div data-tooltip-group="list"><button title="Opens it">Open</button></div>' +
        '<div data-tooltip-group="elsewhere"><button title="Somewhere">s</button></div>',
    ).querySelectorAll('button');
    pointerOver(open!);
    await pass(TOOLTIP_DELAY_MS);
    expect(tooltip()).toBeNull();
    expect(open!.getAttribute('title')).toBe('');
    pointerOut(open!);
    await pass(TOOLTIP_DELAY_MS);
    expect(open!.title).toBe('Opens it');
    expect(await restOn(other!)).toBe('Somewhere');
    groups.list.shown = true;
    expect(await restOn(open!)).toBe('Opens it');
  });

  it('reads groups that the app replaces as a whole, before the page draws again', async () => {
    let groups: TooltipGroups = { list: { shown: false, hideIcons: false } };
    await mounted(undefined, () => groups);
    const open = placed(
      '<div data-tooltip-group="list"><button title="Opens it">Open</button></div>',
    ).querySelector('button')!;
    expect(await restOn(open)).toBeUndefined();
    groups = { list: { shown: true, hideIcons: false } };
    expect(await restOn(open)).toBe('Opens it');
  });

  it("always shows an icon's, unless its group is off and hides its icons' too", async () => {
    const groups = reactive({ list: { shown: false, hideIcons: false } });
    await mounted(undefined, groups);
    const icon = placed(
      '<div data-tooltip-group="list"><button title="Close First"><svg></svg></button></div>',
    ).querySelector('button')!;
    expect(await restOn(icon)).toBe('Close First');
    groups.list.hideIcons = true;
    expect(await restOn(icon)).toBeUndefined();
    expect(icon.title).toBe('Close First');
  });

  it('always tells why a control cannot be used, and shows what explains a term', async () => {
    await mounted(undefined, { list: { shown: false, hideIcons: true } });
    const [term, unusable, off, within] = placed(
      '<div data-tooltip-group="list">' +
        '<button data-tooltip="always" title="What a Draft is">Draft</button>' +
        '<button aria-disabled="true" title="Not now.">x</button>' +
        '<button disabled title="Not yet.">y</button>' +
        '<fieldset disabled><button title="Not here.">z</button></fieldset></div>',
    ).querySelectorAll('button');
    expect(await restOn(term!)).toBe('What a Draft is');
    expect(await restOn(unusable!)).toBe('Not now.');
    expect(await restOn(off!)).toBe('Not yet.');
    expect(await restOn(within!)).toBe('Not here.');
  });

  it('always shows the whole of a name cut off to fit, and no other tooltip for it', async () => {
    await mounted(undefined, { list: { shown: false, hideIcons: true } });
    const [row, tab, described] = placed(
      '<div data-tooltip-group="list">' +
        '<button title="A long name. Opens it."><span class="truncate">A long name</span></button>' +
        '<button class="truncate" title="Show First">First</button>' +
        '<button class="truncate" title="Opens the first one">First</button></div>',
    ).querySelectorAll('button');
    expect(await restOn(row!)).toBeUndefined();
    expect(await restOn(tab!)).toBeUndefined();
    cutOff(row!.querySelector('.truncate')!);
    cutOff(tab!);
    cutOff(described!);
    expect(await restOn(row!)).toBe('A long name. Opens it.');
    expect(await restOn(tab!)).toBe('First. Show First');
    expect(await restOn(described!)).toBe('First. Opens the first one');
    expect(described!.title).toBe('Opens the first one');
  });
});

/** A menu of a group, whose first item opens a submenu, which shows. */
function menuWithSubmenu() {
  const holder = placed(
    '<div role="menu" id="actions" data-tooltip-group="list">' +
      '<button role="menuitem" aria-haspopup="menu" aria-expanded="true" aria-controls="folders">' +
      '<span class="truncate" title="Moves it to a folder">Move to</span></button>' +
      '<button role="menuitem" title="Opens it">Open</button></div>' +
      '<div role="menu" id="folders"><button role="menuitem">Drafts</button></div>',
  );
  const [moveTo, open] = holder.querySelectorAll<HTMLElement>('#actions [role=menuitem]');
  return { moveTo: moveTo!, open: open! };
}

describe('the tooltip of a menu item that opens a submenu', () => {
  it('shows only where its group asks for it, whatever its title is on, and never by itself', async () => {
    const groups = reactive<{ list: TooltipGroupChoice }>({
      list: { shown: true, hideIcons: false },
    });
    await mounted(undefined, groups);
    const { moveTo, open } = menuWithSubmenu();
    const label = moveTo.querySelector('span')!;
    cutOff(label);
    expect(await restOn(moveTo)).toBeUndefined();
    expect(await restOn(label)).toBeUndefined();
    expect(await restOn(open)).toBe('Opens it');
    groups.list.submenus = true;
    expect(await restOn(moveTo)).toBe('Move to. Moves it to a folder');
    expect(await restOn(label)).toBe('Move to. Moves it to a folder');
    groups.list.shown = false;
    expect(await restOn(moveTo)).toBeUndefined();
  });

  it('shows none on a page with no groups', async () => {
    await mounted();
    expect(await restOn(menuWithSubmenu().moveTo)).toBeUndefined();
  });

  it('always says why the item cannot be used', async () => {
    await mounted(undefined, { list: { shown: false, hideIcons: true } });
    const { moveTo } = menuWithSubmenu();
    moveTo.setAttribute('aria-disabled', 'true');
    expect(await restOn(moveTo)).toBe('Moves it to a folder');
  });

  it('waits its whole delay as the pointer moves on to it, so the submenu is open by then', async () => {
    await mounted(undefined, { list: { shown: true, hideIcons: false, submenus: true } });
    const { moveTo, open } = menuWithSubmenu();
    pointerOver(open);
    await pass(TOOLTIP_DELAY_MS);
    expect(tooltip()?.textContent).toBe('Opens it');
    pointerOver(moveTo);
    await pass();
    expect(tooltip()).toBeNull();
    await pass(TOOLTIP_DELAY_MS);
    expect(tooltip()?.textContent).toBe('Moves it to a folder');
  });
});

const boxed = (element: Element, left: number) =>
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(new DOMRect(left, 100, 150, 24));
const leftOfTooltip = () => tooltip()!.parentElement!.style.left;

describe('the tooltip of a menu item whose submenu opens under it', () => {
  it('moves to the side away from the submenu, and back as the submenu closes', async () => {
    await mounted(undefined, { list: { shown: true, hideIcons: false, submenus: true } });
    const { moveTo } = menuWithSubmenu();
    boxed(document.querySelector('#actions')!, 300);
    boxed(document.querySelector('#folders')!, 450);
    boxed(moveTo, 300);
    const turn = async (expanded: boolean) => {
      moveTo.setAttribute('aria-expanded', String(expanded));
      await pass(FRAME_MS);
    };
    await turn(false);
    pointerOver(moveTo);
    await pass(TOOLTIP_DELAY_MS);
    expect(leftOfTooltip()).toBe(`${450 + TOOLTIP_GAP}px`);
    await turn(true);
    expect(leftOfTooltip()).toBe(`${300 - TOOLTIP_GAP}px`);
    await turn(false);
    expect(leftOfTooltip()).toBe(`${450 + TOOLTIP_GAP}px`);
  });
});

describe('in a window of its own, whose elements the project window made', () => {
  it('shows the tooltip, with the whole of a name in parts that was cut off', async () => {
    await mounted();
    const [control] = placed(
      '<button title="Opens it." class="truncate"><b>A long</b><!-- gone --> name</button>',
    ).querySelectorAll('button');
    cutOff(control!);
    await asForeign(() => {
      pointerOver(control!);
      vi.advanceTimersByTime(TOOLTIP_DELAY_MS);
    });
    expect(tooltip()!.textContent).toBe('A long name. Opens it.');
  });

  it('keeps the tooltip while the pointer goes on inside its control', async () => {
    await mounted();
    const holder = placed('<button title="Opens it."><b>Open</b></button>');
    const control = holder.querySelector('button')!;
    pointerOver(control);
    await pass(TOOLTIP_DELAY_MS);
    await asForeign(() =>
      control.dispatchEvent(
        new PointerEvent('pointerout', {
          bubbles: true,
          relatedTarget: holder.querySelector('b'),
        }),
      ),
    );
    await pass();
    expect(tooltip()!.textContent).toBe('Opens it.');
  });

  it('drops a press and a key on a control that cannot be used', async () => {
    pages.push(await mountSuspended(Guarded, { props: { reasons: [] }, attachTo: document.body }));
    const control = placed('<button aria-disabled="true">plain</button>').querySelector('button')!;
    const heard: string[] = [];
    for (const type of ['click', 'keydown']) {
      control.addEventListener(type, () => heard.push(type));
    }
    // A key of another window's kinds is none of this one's `KeyboardEvent`s.
    const enter = Object.assign(new Event('keydown', { bubbles: true, cancelable: true }), {
      key: 'Enter',
    });
    await asForeign(() => {
      control.click();
      control.dispatchEvent(enter);
    });
    expect(heard).toEqual([]);
    expect(enter.defaultPrevented).toBe(true);
  });
});

/** A side panel's tabs, a settings page's tabs and a picker, as GrimSpec has them. */
const Named = defineComponent({
  setup() {
    return () =>
      h('div', [
        h(MagiciansPanelTabs, {
          tabs: [
            { id: 'binder', title: 'Binder' },
            { id: 'inspector', title: 'Inspector', says: "Show the open document's details" },
          ],
          active: 'binder',
          label: 'Side panel',
        }),
        h(
          UTabs,
          {
            items: [{ label: 'Custom fields', value: 'fields', says: 'Changes the fields' }],
            content: false,
          },
          {
            default: ({ item }: { item: { label: string; says: string } }) =>
              h('span', { title: item.says }, item.label),
          },
        ),
        h(MagiciansSelect, {
          modelValue: 'marked',
          items: [{ label: 'Included Documents', value: 'marked' }],
          title: 'Take from the Draft',
        }),
      ]);
  },
});

describe('a name cut off to fit, in the tabs and pickers', () => {
  it('gives its whole name before what it says, and an uncut one only what it says', async () => {
    await mounted(undefined, { list: { shown: false, hideIcons: true } });
    pages.push(await mountInApp(Named));
    const [, inspector, fields] = document.body.querySelectorAll<HTMLElement>('[role=tab]');
    const named = fields!.querySelector<HTMLElement>('[title]')!;
    const picker = document.body.querySelector<HTMLElement>('[role=combobox]')!;
    expect(await restOn(inspector!)).toBe("Show the open document's details");
    expect(await restOn(named)).toBe('Changes the fields');
    expect(await restOn(picker)).toBe('Take from the Draft');
    cutOff(inspector!.querySelector('.truncate')!);
    cutOff(fields!.querySelector('.truncate')!);
    cutOff(picker.querySelector('.truncate')!);
    expect(await restOn(inspector!)).toBe("Inspector. Show the open document's details");
    expect(await restOn(named)).toBe('Custom fields. Changes the fields');
    expect(await restOn(picker)).toBe('Included Documents. Take from the Draft');
    expect([inspector!.title, named.title, picker.title]).toStrictEqual([
      "Show the open document's details",
      'Changes the fields',
      'Take from the Draft',
    ]);
  });

  it('starts with the whole name, also when what it says has the name in it', async () => {
    await mounted();
    const titles = placed(
      [
        ['page', 'Opens the page'],
        ['page', 'pages of the draft'],
        ['page', 'page'],
        ['page', 'page. Opens it'],
        ['Done?', 'Done? Asks first'],
        ['page', 'page.'],
        ['page', 'page\nOpens it'],
        ['page', 'page.\nOpens it'],
        ['Done?', 'Done?'],
        ['page', 'page.html opens'],
      ]
        .map(
          ([name, says]) =>
            `<button title="${says}"><span class="truncate">${name}</span></button>`,
        )
        .join(''),
    ).querySelectorAll('button');
    const shown = [];
    for (const title of titles) {
      cutOff(title.querySelector('.truncate')!);
      shown.push(await restOn(title));
    }
    expect(shown).toStrictEqual([
      'page. Opens the page',
      'page. pages of the draft',
      'page',
      'page. Opens it',
      'Done? Asks first',
      'page.',
      'page\nOpens it',
      'page.\nOpens it',
      'Done?',
      'page. page.html opens',
    ]);
  });

  it('keeps the whole name before a title the page changes while it shows', async () => {
    await mounted();
    const tab = placed(
      '<button role="tab" title="Show Inspector"><span class="truncate">Inspector</span></button>',
    ).querySelector('button')!;
    cutOff(tab.querySelector('.truncate')!);
    pointerOver(tab);
    await pass(TOOLTIP_DELAY_MS);
    expect(tooltip()!.textContent).toBe('Inspector. Show Inspector');
    tab.title = "Show the open document's details";
    await pass();
    expect(tooltip()!.textContent).toBe("Inspector. Show the open document's details");
  });

  it('adds no second mark after a name that already ends its sentence', async () => {
    await mounted();
    const titles = placed(
      ['Is it done?', 'Notes.', 'Stop!', 'And then…']
        .map((name) => `<button title="Opens it"><span class="truncate">${name}</span></button>`)
        .join(''),
    ).querySelectorAll('button');
    for (const title of titles) {
      cutOff(title.querySelector('.truncate')!);
    }
    const shown = [];
    for (const title of titles) {
      shown.push(await restOn(title));
    }
    expect(shown).toStrictEqual([
      'Is it done? Opens it',
      'Notes. Opens it',
      'Stop! Opens it',
      'And then… Opens it',
    ]);
  });

  it('reads a name in parts with a space where the page draws a gap between them', async () => {
    await mounted();
    const gap = 'style="margin-inline-end: 0.25rem"';
    const result = placed(
      '<a href="/compile#the-tab" title="Opens it"><span class="truncate">' +
        `<span ${gap}>Compile &gt;</span><!--v-if--><span ${gap}>The Tab</span>` +
        '<span>Shows the <mark>compile</mark>s</span>' +
        '</span></a>',
    ).querySelector('a')!;
    cutOff(result.querySelector('.truncate')!);
    expect(await restOn(result)).toBe('Compile > The Tab Shows the compiles. Opens it');
  });

  it('reads parts that meet with no gap, or with a space of their own, as the page shows them', async () => {
    await mounted();
    const gap = 'style="margin-inline-end: 0.25rem"';
    const names = placed(
      [
        'B<mark>o</mark><mark>o</mark>k',
        'Shows <mark>it</mark> now',
        `<span ${gap}>Notes: </span><mark>word</mark>`,
        '<span>Guide</span><span style="margin-inline-start: 0.25rem">Install</span>',
      ]
        .map((name) => `<button title="Opens it"><span class="truncate">${name}</span></button>`)
        .join(''),
    ).querySelectorAll('button');
    for (const name of names) {
      cutOff(name.querySelector('.truncate')!);
    }
    const shown = [];
    for (const name of names) {
      shown.push(await restOn(name));
    }
    expect(shown).toStrictEqual([
      'Book. Opens it',
      'Shows it now. Opens it',
      'Notes: word. Opens it',
      'Guide Install. Opens it',
    ]);
  });

  it('describes the control by its own title alone, not again by its name', async () => {
    await mounted();
    const tab = placed(
      '<button role="tab" title="Shows its details"><span class="truncate">Inspector</span></button>',
    ).querySelector('button')!;
    cutOff(tab.querySelector('.truncate')!);
    pointerOver(tab);
    await pass(TOOLTIP_DELAY_MS);
    expect(tooltip()!.textContent).toBe('Inspector. Shows its details');
    const description = document.getElementById(tab.getAttribute('aria-describedby')!)!;
    const heard = [...description.childNodes].filter(
      (part) => !(part instanceof Element && part.getAttribute('aria-hidden') === 'true'),
    );
    expect(heard.map((part) => part.textContent).join('')).toBe('Shows its details');
  });
});
