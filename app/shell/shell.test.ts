import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, defineComponent, h, nextTick, reactive, ref } from 'vue';
import { renderToString } from 'vue/server-renderer';
import MagicError from './MagicError.vue';
import MagiciansDashboardShell from './MagiciansDashboardShell.vue';
import MagiciansLevelBar from '../levels/MagiciansLevelBar.vue';
import { levelIds } from '../levels/levels.ts';
import MagiciansLevelStrip from '../levels/MagiciansLevelStrip.vue';
import MagiciansPagePanel from './MagiciansPagePanel.vue';
import { edgeFade, useScrollEdges } from './useScrollEdges.ts';
import { DISABLED_LOOK } from '../theme/disabled-look.ts';
import { TOOLTIP_DELAY_MS } from '../tooltip/useTooltip.ts';
import { serviceTab } from '../launcher/service-tab.ts';
import { mountInApp } from '../../test/in-app.ts';
import { useColorMode, useCookie, useRouter } from '#imports';

describe('MagicError', () => {
  it('titles itself with the message, and keeps the status and data under a closed Details', async () => {
    const error = await mountSuspended(MagicError, {
      props: {
        error: { code: 'NOT_FOUND', status: 404, message: 'No such note', data: { id: 'n1' } },
      },
    });
    expect(error.text()).toContain('No such note');
    expect(error.text()).not.toContain('NOT_FOUND');
    const details = error.find('details');
    expect(details.attributes('open')).toBeUndefined();
    expect(details.text()).toContain('Status 404');
    expect(details.text()).toContain('"id": "n1"');
  });

  it('shows only the message when the error has no status or data', async () => {
    const error = await mountSuspended(MagicError, {
      props: { error: { code: 'UNAVAILABLE', message: 'Try again' } },
    });
    expect(error.text()).toContain('Try again');
    expect(error.text()).not.toContain('UNAVAILABLE');
    expect(error.find('details').exists()).toBe(false);
  });
});

describe('MagiciansPagePanel', () => {
  it('shows its title, the buttons on its right and its body', async () => {
    const panel = await mountSuspended(MagiciansPagePanel, {
      props: { id: 'home', title: 'Tunnels' },
      slots: { default: () => 'page-body', right: () => 'page-buttons' },
    });
    expect(panel.find('[data-slot="title"]').text()).toBe('Tunnels');
    expect(panel.find('[data-slot="right"]').text()).toContain('page-buttons');
    expect(panel.text()).toContain('page-body');
  });
});

describe('MagiciansDashboardShell', () => {
  it('names the dashboard and lists its pages in its header, with dark mode and account in it', async () => {
    const shell = await mountInApp(MagiciansDashboardShell, {
      props: {
        title: 'A very long SERVICE name that will not fit',
        items: [[{ label: 'Home', to: '/' }]],
      },
      slots: { default: () => 'page-body', account: () => 'account-slot' },
    });
    const header = shell.find('header');
    expect(header.find('[title="A very long SERVICE name that will not fit"]').exists()).toBe(true);
    expect(header.find('nav a').text()).toBe('Home');
    expect(header.text()).toContain('account-slot');
    expect(header.find('button[aria-label*="mode"]').exists()).toBe(true);
    expect(header.text()).not.toContain('page-body');
    expect(shell.text()).toContain('page-body');
    expect(shell.find('aside').exists()).toBe(false);
    expect(shell.find('[aria-label="Wizards"]').exists()).toBe(false);
    expect(shell.find('[data-wizards-strip]').exists()).toBe(false);
    expect(shell.find('[aria-label="How much detail this page shows"]').exists()).toBe(true);
  });

  it('opens its menu from a button in the header, for a narrow screen', async () => {
    const shell = await mountInApp(MagiciansDashboardShell, {
      props: { title: 'Secrets', items: [[{ label: 'Secrets', to: '/' }]] },
    });
    const toggle = shell.find('header button[aria-label="Open menu"]');
    expect(toggle.attributes('title')).toBe('Open menu');
    await toggle.trigger('click');
    await flushPromises();
    const menu = document.body.querySelector('[role="dialog"]');
    expect([...(menu?.querySelectorAll('nav a') ?? [])].map((link) => link.textContent)).toEqual([
      'Secrets',
    ]);
    expect(shell.find('header button[aria-label="Close menu"]').attributes('title')).toBe(
      'Close menu',
    );
    shell.unmount();
  });

  it("follows the app's theme inside the app, with no toggle of its own", async () => {
    Reflect.set(globalThis, 'trunk', {});
    try {
      const colorMode = useColorMode();
      colorMode.preference = 'dark';
      const shell = await mountInApp(MagiciansDashboardShell, {
        props: { title: 'Secrets Service', items: [[{ label: 'Secrets', to: '/' }]] },
      });
      expect(shell.find('button[aria-label*="mode"]').exists()).toBe(false);
      expect(colorMode.preference).toBe('system');
    } finally {
      Reflect.deleteProperty(globalThis, 'trunk');
    }
  });

  it("opens each of its SERVICE's apps in a new tab, from its footer", async () => {
    const shell = await mountInApp(MagiciansDashboardShell, {
      props: {
        title: 'Secrets Service',
        items: [[{ label: 'Secrets', to: '/' }]],
        links: [{ title: 'OpenBao', url: 'https://openbao.example.test/ui/' }],
      },
    });
    expect(shell.findAll('header nav a').map((link) => link.text())).toEqual(['Secrets']);
    const app = shell.find('footer ul[aria-label="Apps"] a');
    expect(app.text()).toBe('Open OpenBao');
    expect(app.attributes()).toMatchObject({
      href: 'https://openbao.example.test/ui/',
      target: 'trunk-openbao',
    });
  });

  it('has no footer when its SERVICE routes no other apps', async () => {
    const shell = await mountInApp(MagiciansDashboardShell, {
      props: { title: 'Trunk', items: [] },
    });
    expect(shell.find('footer').exists()).toBe(false);
  });

  it("keeps the footer's space with a skeleton row while its apps are not known, then shows them", async () => {
    const props = reactive({
      title: 'Secrets',
      items: [],
      links: null as { title: string; url: string }[] | null,
    });
    const shell = await mountInApp(MagiciansDashboardShell, { props });
    expect(shell.find('footer [aria-busy="true"]').exists()).toBe(true);
    props.links = [{ title: 'OpenBao', url: 'https://openbao.example.test/ui/' }];
    await nextTick();
    expect(shell.find('footer [aria-busy="true"]').exists()).toBe(false);
    expect(shell.find('footer a').text()).toBe('Open OpenBao');
  });

  it('keeps a skeleton row while its apps are not known, then has no footer when there are none', async () => {
    const props = reactive({
      title: 'Secrets',
      items: [],
      links: null as { title: string; url: string }[] | null,
    });
    const shell = await mountInApp(MagiciansDashboardShell, { props });
    expect(shell.find('footer [aria-busy="true"]').exists()).toBe(true);
    props.links = [];
    await nextTick();
    expect(shell.find('footer').exists()).toBe(false);
  });

  it('leads back to the Launcher above its name, when given one', async () => {
    const shell = await mountInApp(MagiciansDashboardShell, {
      props: { title: 'Secrets', items: [], launcher: 'https://launcher.example.test:9443/' },
    });
    const back = shell.find('header a[href="https://launcher.example.test:9443/"]');
    expect(back.text()).toBe('Launcher');
    expect(back.attributes('title')).toBe('Goes back to the Launcher');
    expect(back.attributes('target')).toBeUndefined();
    expect(shell.find('header').text().indexOf('Launcher')).toBeLessThan(
      shell.find('header').text().indexOf('Secrets'),
    );
    const bare = await mountInApp(MagiciansDashboardShell, {
      props: { title: 'Launcher', items: [] },
    });
    expect(bare.find('a').exists()).toBe(false);
  });

  it('fades the menu at each edge it has more past, and nowhere when it all fits', async () => {
    const shell = await mountInApp(MagiciansDashboardShell, {
      props: { title: 'Notes', items: [[{ label: 'Home', to: '/' }]] },
    });
    const menu = shell.find<HTMLElement>('header [data-header-menu]');
    const lay = (scrollLeft: number, clientWidth: number, scrollWidth: number) => {
      for (const [name, value] of Object.entries({ scrollLeft, clientWidth, scrollWidth })) {
        Object.defineProperty(menu.element, name, { value, configurable: true });
      }
      menu.element.dispatchEvent(new Event('scroll'));
    };
    lay(0, 300, 300);
    await nextTick();
    expect(menu.attributes('style') ?? '').not.toContain('mask');
    lay(0, 300, 900);
    await nextTick();
    expect(menu.attributes('data-more-after')).toBeDefined();
    expect(menu.attributes('data-more-before')).toBeUndefined();
    expect(menu.attributes('style')).toContain('transparent)');
    lay(600, 300, 900);
    await nextTick();
    expect(menu.attributes('data-more-before')).toBeDefined();
    expect(menu.attributes('data-more-after')).toBeUndefined();
    expect(menu.attributes('style')).toContain(
      'linear-gradient(to right, transparent, black 2rem, black)',
    );
  });

  // The page lays nothing out in tests, so these are the sizes that the test gives each part of the bar.
  it('keeps the way back and every menu entry whole, scrolling a menu too long for the bar', async () => {
    const shell = await mountInApp(MagiciansDashboardShell, {
      props: {
        title: 'Workgraph Service',
        launcher: 'https://launcher.example.test:9443/',
        items: [
          [{ label: 'Initiatives', to: '/' }],
          [
            { label: 'Create an initiative', to: '/wizards/a' },
            { label: "Change an initiative's title or description", to: '/wizards/b' },
          ],
        ],
      },
    });
    const part = (slot: string) => shell.find(`header [data-slot="${slot}"]`).classes();
    // Its name gives way only past a third of the bar, and never under the menu.
    expect(part('left')).toEqual(
      expect.arrayContaining(['lg:max-w-[33%]', 'lg:flex-none', 'lg:shrink-0']),
    );
    expect(part('left')).not.toContain('lg:flex-1');
    expect(part('right')).toEqual(expect.arrayContaining(['shrink-0', 'lg:flex-none']));
    expect(part('right')).not.toContain('lg:flex-1');
    // The menu takes the room between them, and scrolls across rather than cut an entry short.
    expect(part('center')).toEqual(expect.arrayContaining(['flex-1', 'min-w-0']));
    // It scrolls in a row of its own, which fades where more continues.
    expect(shell.find('header [data-header-menu]').classes()).toEqual(
      expect.arrayContaining(['min-w-0', 'overflow-x-auto']),
    );
    const menu = shell.find('header [data-header-menu] nav');
    expect(menu.classes()).toEqual(expect.arrayContaining(['w-max', '[&>div]:shrink-0']));
    const entries = menu.findAll('[data-slot="item"]');
    expect(entries.map((entry) => entry.text())).toEqual([
      'Initiatives',
      'Create an initiative',
      "Change an initiative's title or description",
    ]);
    for (const entry of entries) {
      expect(entry.classes()).toContain('shrink-0');
    }
    expect(shell.find('header a[href="https://launcher.example.test:9443/"]').classes()).toContain(
      'max-w-full',
    );
  });

  it("tells why a page's control cannot be used, by pointer or keyboard, and drops a press on it", async () => {
    vi.useFakeTimers();
    const pressed = vi.fn<() => void>();
    const shell = await mountInApp(MagiciansDashboardShell, {
      props: { title: 'Projects', items: [] },
      slots: {
        default: () =>
          h(
            'button',
            { 'aria-disabled': 'true', title: 'Sign in first.', onClick: pressed },
            'Add',
          ),
      },
    });
    const add = shell.find<HTMLButtonElement>('button[title="Sign in first."]');
    await add.trigger('click');
    expect(pressed).not.toHaveBeenCalled();
    add.element.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
    await vi.advanceTimersByTimeAsync(TOOLTIP_DELAY_MS);
    await nextTick();
    expect(document.body.querySelector('[data-testid=tooltip]')?.textContent).toBe(
      'Sign in first.',
    );
    add.element.dispatchEvent(new PointerEvent('pointerout', { bubbles: true }));
    await nextTick();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    add.element.focus();
    await vi.advanceTimersByTimeAsync(TOOLTIP_DELAY_MS);
    await nextTick();
    expect(document.activeElement).toBe(add.element);
    expect(document.body.querySelector('[data-testid=tooltip]')?.textContent).toBe(
      'Sign in first.',
    );
    add.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(pressed).not.toHaveBeenCalled();
    shell.unmount();
    vi.useRealTimers();
  });
});

/** The narrow screen's drawer of wizards, while it is out. */
const drawer = () => document.body.querySelector('[role="dialog"]');

/** A menu that holds a wizard that cannot run, whose `onSelect` is `pressed`. */
const unavailableWizard = (pressed: () => void) => [
  [
    { label: 'Home', to: '/' },
    {
      label: 'Create a note',
      to: '/wizards/notes.create',
      'aria-disabled': 'true',
      title: 'The notebook is full',
      onSelect: pressed,
    },
  ],
];

/**
 * What a person meets at a menu entry: its label, whether it is in the tab order and takes focus,
 * the tooltip it then shows, and what a click, a middle-click and Enter on it do. This app has no
 * routes for a press to move to: the SERVICE dashboard's tests show that the route stays.
 */
async function meet(entry: HTMLElement) {
  const label = entry.textContent?.trim();
  const unavailable = entry.getAttribute('aria-disabled');
  const tabIndex = entry.tabIndex;
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
  entry.focus();
  await vi.advanceTimersByTimeAsync(TOOLTIP_DELAY_MS);
  await nextTick();
  const focused = document.activeElement === entry;
  const tooltip = document.body.querySelector('[data-testid=tooltip]')?.textContent;
  const press = new MouseEvent('click', { bubbles: true, cancelable: true });
  entry.dispatchEvent(press);
  const middle = new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 });
  entry.dispatchEvent(middle);
  entry.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await vi.advanceTimersByTimeAsync(0);
  return {
    label,
    unavailable,
    tabIndex,
    focused,
    tooltip,
    clickDropped: press.defaultPrevented,
    middleClickDropped: middle.defaultPrevented,
  };
}

/** An unavailable wizard's entry, met by keyboard and pressed: it says why and does nothing. */
const metUnavailable = {
  label: 'Create a note',
  unavailable: 'true',
  tabIndex: 0,
  focused: true,
  tooltip: 'The notebook is full',
  clickDropped: true,
  middleClickDropped: true,
};

describe('useScrollEdges() on the server', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('draws the row with no fade, having no page to measure', async () => {
    // Node, which renders the page on the server, has no DOM.
    vi.stubGlobal('HTMLElement', undefined);
    const Row = defineComponent({
      setup() {
        const { before, after } = useScrollEdges(ref<HTMLElement>());
        return () => {
          const fade = edgeFade(before.value, after.value);
          return h('div', fade ? { style: fade } : {}, 'Home');
        };
      },
    });
    expect(await renderToString(createSSRApp(Row))).toBe('<div>Home</div>');
  });
});

describe("MagiciansDashboardShell's menu entry that cannot be used now", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('stays in reach of the keyboard in the menu across the header, says why, and drops a press', async () => {
    vi.useFakeTimers();
    const pressed = vi.fn<() => void>();
    const shell = await mountInApp(MagiciansDashboardShell, {
      props: { title: 'Notes', items: unavailableWizard(pressed) },
    });
    const entry = shell.find<HTMLElement>('header nav [title="The notebook is full"]');
    expect(await meet(entry.element)).toEqual(metUnavailable);
    expect(pressed).not.toHaveBeenCalled();
    shell.unmount();
  });

  it("does the same in the narrow screen's menu", async () => {
    vi.useFakeTimers();
    const pressed = vi.fn<() => void>();
    const shell = await mountInApp(MagiciansDashboardShell, {
      props: { title: 'Notes', items: unavailableWizard(pressed) },
    });
    await shell.find('header button[aria-label="Open menu"]').trigger('click');
    await nextTick();
    const entry = document.body.querySelector<HTMLElement>(
      '[role="dialog"] nav [title="The notebook is full"]',
    );
    if (!entry) {
      throw new Error('The narrow menu has no entry for the wizard');
    }
    expect(await meet(entry)).toEqual(metUnavailable);
    expect(pressed).not.toHaveBeenCalled();
    shell.unmount();
  });
});

/** Forgets the choice that the page keeps in its cookie. */
async function forget() {
  useCookie('dashboard-sidebar-wizards').value = undefined;
  await nextTick();
}

describe("MagiciansDashboardShell's column of wizards", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  const column = '[aria-label="Wizards"]';
  const wizards = [
    { label: 'Create an initiative', to: '/wizards/a' },
    { label: "Change a node's label, kind, issue, milestone, state or clarity", to: '/wizards/b' },
  ];

  /** Opens the column from its strip, as it starts collapsed. */
  async function bringBack(shell: Awaited<ReturnType<typeof mountInApp>>) {
    await shell.find(`${column} button[title="Brings back the wizards"]`).trigger('click');
    await nextTick();
  }
  beforeEach(forget);
  afterEach(forget);

  it('lists each wizard by its whole title on the left of the page, wrapping, in a column a person can widen', async () => {
    const shell = await mountInApp(MagiciansDashboardShell, {
      props: { title: 'Workgraph Service', items: [[{ label: 'Initiatives', to: '/' }]], wizards },
      slots: { default: () => 'page-body' },
    });
    await bringBack(shell);
    const entries = shell.findAll(`${column} nav a`);
    expect(entries.map((entry) => [entry.text(), entry.attributes('href')])).toEqual([
      ['Create an initiative', '/wizards/a'],
      ["Change a node's label, kind, issue, milestone, state or clarity", '/wizards/b'],
    ]);
    for (const entry of entries) {
      expect(entry.find('[data-slot="linkLabel"]').classes()).toContain('whitespace-normal');
    }
    expect(shell.find(column).text()).toContain('Wizards');
    // The header keeps the pages; the wizards are only in the column.
    expect(shell.findAll('header nav a').map((a) => a.text())).toEqual(['Initiatives']);
    expect(shell.find(`${column} + [data-slot="handle"]`).exists()).toBe(true);
    expect(shell.find(column).attributes('style')).toContain('--width: 16rem');
    shell.unmount();
  });

  it('starts collapsed to a strip that brings it back, each saying what it does', async () => {
    const shell = await mountInApp(MagiciansDashboardShell, {
      props: { title: 'Workgraph Service', items: [], wizards },
    });
    const collapsed = () => {
      expect(shell.find(column).attributes('data-collapsed')).toBe('true');
      expect(shell.findAll(`${column} nav a`)).toHaveLength(0);
      expect(shell.find(`${column} button[title="Brings back the wizards"]`).text()).toBe(
        'Wizards',
      );
    };
    collapsed();
    await bringBack(shell);
    expect(shell.find(column).attributes('data-collapsed')).toBe('false');
    expect(shell.findAll(`${column} nav a`)).toHaveLength(2);
    const collapse = shell.find(`${column} button[aria-label="Collapse to a strip"]`);
    expect(collapse.attributes('title')).toBe('Collapses this to a strip');
    await collapse.trigger('click');
    await nextTick();
    collapsed();
    shell.unmount();
  });

  it('keeps the choice to open or collapse it for the next page', async () => {
    const page = { props: { title: 'Workgraph Service', items: [], wizards } };
    const first = await mountInApp(MagiciansDashboardShell, page);
    await bringBack(first);
    first.unmount();
    const second = await mountInApp(MagiciansDashboardShell, page);
    expect(second.find(column).attributes('data-collapsed')).toBe('false');
    await second.find(`${column} button[aria-label="Collapse to a strip"]`).trigger('click');
    await nextTick();
    second.unmount();
    const third = await mountInApp(MagiciansDashboardShell, page);
    expect(third.find(column).attributes('data-collapsed')).toBe('true');
    third.unmount();
  });

  it('slides out as a drawer from the strip on its edge, on a narrow screen, and away again', async () => {
    const shell = await mountInApp(MagiciansDashboardShell, {
      props: { title: 'Workgraph Service', items: [], wizards },
    });
    expect(drawer()).toBeNull();
    const strip = shell.find('[data-wizards-strip]');
    expect(strip.text()).toBe('Wizards');
    expect(strip.attributes('title')).toBe('Brings back the wizards');
    expect(strip.classes()).toContain('lg:hidden');
    await strip.trigger('click');
    await flushPromises();
    expect(
      [...(drawer()?.querySelectorAll('nav a') ?? [])].map((link) => link.textContent),
    ).toEqual(wizards.map(({ label }) => label));
    // Its own close button puts it away, and the strip slides it out again.
    const close = drawer()!.querySelector<HTMLButtonElement>(
      'button[aria-label="Close the wizards"]',
    )!;
    expect(close.title).toBe('Puts the wizards away');
    close.click();
    await flushPromises();
    expect(drawer()).toBeNull();
    await strip.trigger('click');
    await flushPromises();
    expect(drawer()?.getAttribute('data-state')).toBe('open');
    shell.unmount();
  });

  it('keeps a wizard that cannot run now in reach of the keyboard, saying why only in its tooltip and description, and drops a press', async () => {
    vi.useFakeTimers();
    const pressed = vi.fn<() => void>();
    const shell = await mountInApp(MagiciansDashboardShell, {
      props: {
        title: 'Notes',
        items: [],
        wizards: [
          {
            label: 'Create a note',
            to: '/wizards/notes.create',
            'aria-disabled': 'true',
            title: 'The notebook is full',
            description: 'The notebook is full',
            onSelect: pressed,
          },
        ],
      },
    });
    await bringBack(shell);
    const entry = shell.find<HTMLElement>(`${column} nav [title="The notebook is full"]`);
    expect(entry.attributes('aria-description')).toBe('The notebook is full');
    expect(shell.find(column).text()).not.toContain('The notebook is full');
    expect(await meet(entry.element)).toEqual(metUnavailable);
    expect(pressed).not.toHaveBeenCalled();
    shell.unmount();
  });
});

const shown = () => document.documentElement.getAttribute('data-magicians-level');
/** A page's reason for the one level that it does not offer. */
const NOT_OFFERED = { tinkering: 'This page has the same steps as at Learning.' };

describe('MagiciansLevelStrip', () => {
  it('shows four levels and marks the one picked', async () => {
    const strip = await mountSuspended(MagiciansLevelStrip, { props: { level: 'working' } });
    const buttons = strip.findAll('button');
    expect(buttons.map((b) => b.text())).toEqual([
      'LEARNING',
      'TINKERING',
      'WORKING',
      'PROFESSIONAL',
    ]);
    expect(buttons[2]?.attributes('aria-checked')).toBe('true');
    await buttons[0]?.trigger('click');
    expect(strip.emitted('pick')?.[0]).toEqual(['learning']);
    for (const button of buttons) {
      expect(button.attributes()).not.toHaveProperty('aria-disabled');
      expect(button.attributes()).not.toHaveProperty('aria-description');
    }
  });

  it('disables a level that the page does not offer, with its reason, and drops a click on it', async () => {
    const strip = await mountSuspended(MagiciansLevelStrip, {
      props: { level: 'learning', levelsNotOffered: NOT_OFFERED },
    });
    const tinkering = strip.findAll('button')[1]!;
    expect(tinkering.attributes()).toMatchObject({
      'aria-disabled': 'true',
      'aria-description': NOT_OFFERED.tinkering,
      title: NOT_OFFERED.tinkering,
    });
    expect(tinkering.attributes()).not.toHaveProperty('disabled');
    expect(tinkering.classes()).toEqual(expect.arrayContaining(DISABLED_LOOK.split(' ')));
    await tinkering.trigger('click');
    expect(strip.emitted('pick')).toBeUndefined();
    await strip.findAll('button')[2]!.trigger('click');
    expect(strip.emitted('pick')).toEqual([['working']]);
    // The level that the page has now still looks it, also where the page does not offer it.
    await strip.setProps({ level: 'tinkering' });
    expect(tinkering.attributes('aria-checked')).toBe('true');
    expect(tinkering.classes()).not.toContain('aria-disabled:opacity-75');
  });
});

function declare(content: string) {
  const meta = document.createElement('meta');
  meta.name = 'magicians-levels';
  meta.content = content;
  document.head.append(meta);
  return meta;
}
async function mounted() {
  const bar = await mountSuspended(MagiciansLevelBar);
  await nextTick();
  return bar;
}

describe('MagiciansLevelBar', () => {
  afterEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-magicians-level');
    Reflect.deleteProperty(globalThis, 'trunk');
  });

  it('shows the strip in a plain browser, and tells the page its presentation', async () => {
    const bar = await mounted();
    expect(bar.findAll('button[role="radio"]')).toHaveLength(4);
    expect(bar.find('p').exists()).toBe(false);
    expect(bar.find('button[role="radio"]').attributes('title')).toContain(
      'This page looks the same at every level.',
    );
    expect(shown()).toBe('learning');
  });

  it('keeps a picked level for this screen, mirrored until the page declares it', async () => {
    const bar = await mounted();
    await bar.findAll('button[role="radio"]')[2]?.trigger('click');
    expect(shown()).toBe('professional');
    expect(bar.text()).not.toContain('clicking on');
    const again = await mounted();
    expect(again.findAll('button')[2]?.attributes('aria-checked')).toBe('true');
    expect(shown()).toBe('professional');
  });

  it('starts at the first level when what was saved is not a level', async () => {
    localStorage.setItem('magicians-level', 'building');
    const bar = await mounted();
    expect(bar.findAll('button')[0]?.attributes('aria-checked')).toBe('true');
  });

  it('shows the nearest level that the page offers, and keeps the choice for a page that offers it', async () => {
    localStorage.setItem('magicians-level', 'professional');
    const reason = 'This page has no Professional view.';
    const bar = await mountSuspended(MagiciansLevelBar, {
      props: { levelsNotOffered: { professional: reason } },
    });
    await nextTick();
    const chosen = () =>
      bar
        .findAll('button[role="radio"]')
        .map((level) => level.attributes('aria-checked'))
        .indexOf('true');
    expect(chosen()).toBe(2);
    expect(localStorage.getItem('magicians-level')).toBe('professional');
    await bar.setProps({ levelsNotOffered: { professional: reason, working: reason } });
    expect(chosen()).toBe(1);
    expect(shown()).toBe('learning');
    await bar.setProps({ levelsNotOffered: {} });
    expect(chosen()).toBe(3);
    expect(shown()).toBe('professional');
  });

  it('starts at the simpler of two levels as near, where the page does not offer its own', async () => {
    localStorage.setItem('magicians-level', 'tinkering');
    const bar = await mountInApp(MagiciansDashboardShell, {
      props: { title: 'Notes', items: [], levelsNotOffered: NOT_OFFERED },
    });
    await nextTick();
    expect(bar.findAll('button[role="radio"]')[0]!.attributes('aria-checked')).toBe('true');
    expect(shown()).toBe('learning');
    bar.unmount();
  });

  it('shows the level that the person chose where the page offers none', async () => {
    localStorage.setItem('magicians-level', 'working');
    const none = Object.fromEntries(levelIds.map((id) => [id, 'This page has one view.']));
    const bar = await mountSuspended(MagiciansLevelBar, { props: { levelsNotOffered: none } });
    await nextTick();
    expect(bar.findAll('button')[2]!.attributes('aria-checked')).toBe('true');
    expect(shown()).toBe('professional');
  });

  it('works for the visit, and keeps no choice, when the browser blocks storage', async () => {
    const blocked = vi.spyOn(globalThis, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Access is denied for this document.', 'SecurityError');
    });
    const bar = await mounted();
    expect(bar.findAll('button')[0]?.attributes('aria-checked')).toBe('true');
    await bar.findAll('button[role="radio"]')[2]?.trigger('click');
    expect(bar.findAll('button')[2]?.attributes('aria-checked')).toBe('true');
    expect(shown()).toBe('professional');
    blocked.mockRestore();
    const again = await mounted();
    expect(again.findAll('button')[0]?.attributes('aria-checked')).toBe('true');
  });

  it('follows what the page declares, and reads it again when the page changes', async () => {
    const meta = declare('learning tinkering professional');
    const bar = await mounted();
    expect(bar.text()).not.toContain('looks the same');
    await bar.findAll('button[role="radio"]')[1]?.trigger('click');
    expect(shown()).toBe('tinkering');
    // Another page of the app. Nothing here draws <NuxtPage>, which moves the route on once a new
    // page resolves, so the two pages share one component and key: Nuxt moves it at once then.
    const router = useRouter();
    const removeRoute = router.addRoute({
      path: '/pages/:name',
      component: defineComponent({ render: () => h('div') }),
      meta: { key: 'one page' },
    });
    await router.push('/pages/first');
    meta.remove();
    await router.push('/pages/second');
    await nextTick();
    expect(shown()).toBe('learning');
    removeRoute();
  });

  it('leaves the level to the frame inside the app, which already shows the strip', async () => {
    Reflect.set(globalThis, 'trunk', {});
    const bar = await mounted();
    expect(bar.find('header').exists()).toBe(false);
    expect(shown()).toBeNull();
  });
});

describe('serviceTab()', () => {
  it("names a tab for the SERVICE's hostname, and for the text when it is not an address", () => {
    expect(serviceTab('https://openbao.example.test/ui/')).toBe('trunk-openbao');
    expect(serviceTab('https://localhost/')).toBe('trunk-localhost');
    expect(serviceTab('openbao')).toBe('trunk-openbao');
  });

  it('gives each IP address a tab of its own', () => {
    expect(serviceTab('http://192.0.2.5')).toBe('trunk-192.0.2.5');
    expect(serviceTab('http://192.0.2.6/files')).toBe('trunk-192.0.2.6');
    expect(serviceTab('http://[2001:db8::5]')).toBe('trunk-[2001:db8::5]');
    expect(serviceTab('http://[2001:db8::6]')).toBe('trunk-[2001:db8::6]');
  });
});
