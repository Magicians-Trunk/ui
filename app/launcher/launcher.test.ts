import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { VisAxis, VisGroupedBar, VisLine, VisXYContainer } from '@unovis/vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import MagiciansCatalogCard from './MagiciansCatalogCard.vue';
import MagiciansServiceCard from './MagiciansServiceCard.vue';
import MagiciansServiceList from './MagiciansServiceList.vue';
import MagiciansWidgetChart from './MagiciansWidgetChart.vue';
import MagiciansTodoItem from './MagiciansTodoItem.vue';
import MagiciansTodoPanel from './MagiciansTodoPanel.vue';
import MagiciansWidgetCard from './MagiciansWidgetCard.vue';
import MagiciansWidgetLink from './MagiciansWidgetLink.vue';
import MagiciansWidgetList from './MagiciansWidgetList.vue';
import MagiciansWidgetStat from './MagiciansWidgetStat.vue';
import MagiciansWidgetStatus from './MagiciansWidgetStatus.vue';
import type { ServiceInfo, Todo, Widget } from './launcher.ts';
import { levelAttribute } from '../levels/levels.ts';

const base = { id: 'w1', title: 'Disk', link: 'https://files.example.test/' };

describe('MagiciansWidgetStat', () => {
  it('shows the value, unit and label', async () => {
    const stat = await mountSuspended(MagiciansWidgetStat, {
      props: { data: { value: 42, unit: 'GB', label: 'used' } },
    });
    expect(stat.text()).toContain('42');
    expect(stat.text()).toContain('GB');
    expect(stat.text()).toContain('used');
  });

  it('omits the unit and label when absent', async () => {
    const stat = await mountSuspended(MagiciansWidgetStat, { props: { data: { value: 'ok' } } });
    expect(stat.text()).toBe('ok');
  });
});

describe('MagiciansWidgetList', () => {
  it('links the rows that have an href and shows the values', async () => {
    const list = await mountSuspended(MagiciansWidgetList, {
      props: {
        data: {
          items: [
            { label: 'Jellyfin', value: 'running', href: 'https://jf.example.test/' },
            { label: 'Plain' },
          ],
        },
      },
    });
    expect(list.findAll('li')).toHaveLength(2);
    expect(list.find('a').attributes('href')).toBe('https://jf.example.test/');
    expect(list.find('a').attributes('title')).toBe('Opens https://jf.example.test/');
    expect(list.text()).toContain('running');
    expect(list.text()).toContain('Plain');
  });
});

describe('MagiciansWidgetLink', () => {
  it('renders a button to the href', async () => {
    const link = await mountSuspended(MagiciansWidgetLink, {
      props: { data: { href: 'https://docs.example.test/', label: 'Read the docs' } },
    });
    expect(link.find('a').attributes('href')).toBe('https://docs.example.test/');
    expect(link.find('a').attributes('target')).toBe('trunk-docs');
    expect(link.find('a').attributes('rel')).toBeUndefined();
    expect(link.find('a').attributes('title')).toBe('Opens https://docs.example.test/');
    expect(link.text()).toContain('Read the docs');
  });
});

describe('MagiciansWidgetStatus', () => {
  it.each([
    ['ok', 'OK', 'text-success'],
    ['warning', 'Warning', 'text-warning'],
    ['error', 'Error', 'text-error'],
    ['unknown', 'Not known', 'text-default'],
  ] as const)('says %s as "%s", coloured %s', async (state, words, textClass) => {
    const status = await mountSuspended(MagiciansWidgetStatus, { props: { data: { state } } });
    expect(status.text()).toBe(words);
    expect(status.html()).toContain(textClass);
  });

  it('shows the message', async () => {
    const status = await mountSuspended(MagiciansWidgetStatus, {
      props: { data: { state: 'error', message: 'Disk full' } },
    });
    expect(status.text()).toContain('Disk full');
  });
});

// Unovis redraws on animation frames, which fire into happy-dom after a test has ended.
const mounted: { unmount: () => void }[] = [];
beforeEach(() => vi.stubGlobal('requestAnimationFrame', () => 0));
afterEach(() => {
  for (const wrapper of mounted.splice(0)) {
    wrapper.unmount();
  }
  vi.unstubAllGlobals();
});

describe('MagiciansWidgetChart', () => {
  const series = [
    {
      name: 'a',
      points: [
        { x: 'Mon', y: 1 },
        { x: 'Tue', y: 2 },
      ],
    },
    { name: 'b', points: [{ x: 'Tue', y: 5 }] },
  ];

  it.each(['line', 'bar'] as const)('draws a %s chart and names its series', async (type) => {
    const chart = await mountSuspended(MagiciansWidgetChart, { props: { data: { type, series } } });
    mounted.push(chart);
    await nextTick();
    await nextTick();
    expect(chart.findComponent(type === 'line' ? VisLine : VisGroupedBar).exists()).toBe(true);
    expect(chart.text()).toContain('a');
    expect(chart.text()).toContain('b');
  });

  it('puts the x values in order of first appearance and leaves gaps empty', async () => {
    const chart = await mountSuspended(MagiciansWidgetChart, {
      props: { data: { type: 'line', series } },
    });
    mounted.push(chart);
    await nextTick();
    await nextTick();
    // Unovis's components are generic, so their props type as none: each is read as unknown.
    const container: Record<string, unknown> = chart.findComponent(VisXYContainer).props();
    if (!Array.isArray(container.data)) {
      throw new Error('the chart has no rows');
    }
    const rows = container.data;
    const { x, y }: Record<string, unknown> = chart.findComponent(VisLine).props();
    if (typeof x !== 'function' || !Array.isArray(y)) {
      throw new Error('the line has no accessors');
    }
    expect(rows.map((row) => x(row))).toEqual([0, 1]);
    expect(rows.map((row) => y.map((accessor) => accessor(row)))).toEqual([
      [1, undefined],
      [2, 5],
    ]);
    const { tickFormat: tick }: Record<string, unknown> = chart
      .findAllComponents(VisAxis)[0]!
      .props();
    if (typeof tick !== 'function') {
      throw new Error('the axis has no tick format');
    }
    expect(tick(1)).toBe('Tue');
    expect(tick(9)).toBe('');
  });

  it('keeps two series with one name apart, in the chart and under it', async () => {
    const twins = ['Memory', 'Disk', 'Disk'].map((name, y) => ({
      name,
      points: [{ x: 'Mon', y }],
    }));
    const chart = await mountSuspended(MagiciansWidgetChart, {
      props: { data: { type: 'line', series: twins } },
    });
    mounted.push(chart);
    await nextTick();
    await nextTick();
    await chart.setProps({ data: { type: 'line', series: twins.toReversed() } });
    expect(chart.findAll('li').map((each) => each.text())).toEqual(['Disk', 'Disk', 'Memory']);
    const { data }: Record<string, unknown> = chart.findComponent(VisXYContainer).props();
    expect(data).toEqual([{ index: 0, values: [2, 1, 0] }]);
  });

  it.each(['index', '__proto__'])('places the points of a series named %s', async (name) => {
    const points = [
      { x: 'Mon', y: 40 },
      { x: 'Tue', y: 50 },
    ];
    const chart = await mountSuspended(MagiciansWidgetChart, {
      props: { data: { type: 'line', series: [{ name, points }] } },
    });
    mounted.push(chart);
    await nextTick();
    await nextTick();
    const { data }: Record<string, unknown> = chart.findComponent(VisXYContainer).props();
    const { x, y }: Record<string, unknown> = chart.findComponent(VisLine).props();
    if (!Array.isArray(data) || typeof x !== 'function' || !Array.isArray(y)) {
      throw new Error('the line has no rows or accessors');
    }
    expect(data.map((row) => [x(row), y[0](row)])).toEqual([
      [0, 40],
      [1, 50],
    ]);
  });
});

describe('MagiciansWidgetCard', () => {
  it('disables its link, and keeps it, while the widget leads nowhere yet', async () => {
    const { link: _, ...unlinked } = base;
    const widget: Widget = { ...unlinked, kind: 'stat', data: { value: 7 } };
    const card = await mountSuspended(MagiciansWidgetCard, { props: { widget } });
    const open = card.find('button[aria-label="Open the SERVICE\'s dashboard"]');
    expect(open.attributes('aria-disabled')).toBe('true');
    expect(open.attributes('disabled')).toBeUndefined();
    expect(open.attributes('href')).toBeUndefined();
    expect(open.attributes('title')).toBe("This link isn't one The Trunk can open safely");
  });

  const widgets: [Widget['kind'], Widget, string][] = [
    ['stat', { ...base, kind: 'stat', data: { value: 7 } }, 'MagiciansWidgetStat'],
    ['list', { ...base, kind: 'list', data: { items: [{ label: 'a' }] } }, 'MagiciansWidgetList'],
    [
      'link',
      { ...base, kind: 'link', data: { href: 'https://x.example.test/', label: 'x' } },
      'MagiciansWidgetLink',
    ],
    ['status', { ...base, kind: 'status', data: { state: 'ok' } }, 'MagiciansWidgetStatus'],
    [
      'chart',
      {
        ...base,
        kind: 'chart',
        data: { type: 'line', series: [{ name: 's', points: [{ x: 1, y: 2 }] }] },
      },
      'MagiciansWidgetChart',
    ],
  ];

  it.each(widgets)('renders a %s widget with its own component', async (_kind, widget, name) => {
    const card = await mountSuspended(MagiciansWidgetCard, { props: { widget } });
    mounted.push(card);
    expect(card.findComponent({ name }).exists()).toBe(true);
    expect(card.text()).toContain('Disk');
    expect(card.find('a[aria-label]').attributes('href')).toBe(base.link);
    expect(card.find('a[aria-label]').attributes('title')).toBe("Opens the SERVICE's dashboard");
  });
});

const todo: Todo = {
  id: 't1',
  title: 'Approve the change',
  for: { person: 'u1' },
  project: 'Home',
  link: 'https://orch.example.test/changes/1',
};

describe('MagiciansTodoItem', () => {
  it('shows the title as a link and the PROJECT', async () => {
    const item = await mountSuspended(MagiciansTodoItem, { props: { todo } });
    expect(item.find('a').attributes('href')).toBe(todo.link);
    expect(item.find('a').attributes('title')).toBe(`Opens ${todo.link}`);
    expect(item.text()).toContain('Approve the change');
    expect(item.text()).toContain('Home');
  });
});

describe('MagiciansTodoPanel', () => {
  it('lists the to-dos', async () => {
    const panel = await mountSuspended(MagiciansTodoPanel, {
      props: { todos: [todo, { ...todo, id: 't2', title: 'Second' }] },
    });
    expect(panel.findAllComponents(MagiciansTodoItem)).toHaveLength(2);
  });

  it('says so when there is nothing to do', async () => {
    const panel = await mountSuspended(MagiciansTodoPanel, { props: { todos: [] } });
    expect(panel.text()).toContain('Nothing waits for you.');
  });
});

describe('MagiciansServiceCard', () => {
  const service: ServiceInfo = {
    name: 'Jellyfin',
    project: 'Home',
    state: 'running',
    cpu: 'high',
    memory: 'low',
    description: 'Media server',
    icon: 'i-lucide-film',
    dashboard: 'https://jf.example.test/',
  };

  it('says only what a running SERVICE is using near its limit', async () => {
    const card = await mountSuspended(MagiciansServiceCard, { props: { service } });
    expect(card.text()).toContain('Jellyfin');
    expect(card.text()).toContain('Running');
    expect(card.text()).toContain('Media server');
    expect(card.text()).toContain('Processor near its limit');
    expect(card.text()).not.toContain('Memory');
    expect(card.find('a').attributes('href')).toBe('https://jf.example.test/');
  });

  it("opens the SERVICE's other apps in their own named tab, with or without a dashboard", async () => {
    const links = [{ title: 'authentik', url: 'https://auth.example.test/if/admin/' }];
    const card = await mountSuspended(MagiciansServiceCard, {
      props: { service: { ...service, links } },
    });
    expect(card.findAll('a').map((a) => [a.text(), a.attributes('target')])).toEqual([
      ['Open dashboard', undefined],
      ['Open authentik', 'trunk-auth'],
    ]);
    expect(card.findAll('a').map((a) => a.attributes('title'))).toEqual([
      "Opens Jellyfin's dashboard, where it is run",
      'Opens https://auth.example.test/if/admin/',
    ]);
    const bare = await mountSuspended(MagiciansServiceCard, {
      props: { service: { ...service, dashboard: undefined, links } },
    });
    expect(bare.find('a').attributes('href')).toBe('https://auth.example.test/if/admin/');
  });

  it('says nothing about use below the limit, nor with no dashboard a link', async () => {
    const card = await mountSuspended(MagiciansServiceCard, {
      props: { service: { ...service, cpu: 'medium', dashboard: undefined } },
    });
    expect(card.text()).not.toContain('limit');
    expect(card.find('a').exists()).toBe(false);
  });

  it.each([
    ['starting', 'Starting up'],
    ['stopped', 'Stopped'],
    ['broken', 'Broken'],
  ] as const)('shows %s without resource levels', async (state, label) => {
    const card = await mountSuspended(MagiciansServiceCard, {
      props: { service: { ...service, state } },
    });
    expect(card.text()).toContain(label);
    expect(card.text()).not.toContain('limit');
  });
});

/** Gives the page the presentation `level`, as the shell does. */
const presented = (level: string) => document.documentElement.setAttribute(levelAttribute, level);

describe('MagiciansServiceCard presentations', () => {
  const service: ServiceInfo = {
    name: 'Jellyfin',
    project: 'Home',
    state: 'running',
    images: ['jellyfin/jellyfin:10.10', 'nginx:1.27'],
    ports: [8096, 8920],
    containers: ['jellyfin', 'proxy'],
    runningSince: '2026-11-27T09:00:00Z',
  };
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-30T10:30:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
    document.documentElement.removeAttribute(levelAttribute);
  });

  it("shows what runs the SERVICE at Professional, and follows the shell's change of level", async () => {
    presented('professional');
    const card = await mountSuspended(MagiciansServiceCard, { props: { service } });
    expect(card.findAll('dt').map((dt) => dt.text())).toEqual([
      'Images',
      'Ports',
      'Containers',
      'Uptime',
    ]);
    expect(card.findAll('dd').map((dd) => dd.text())).toEqual([
      'jellyfin/jellyfin:10.10, nginx:1.27',
      '8096, 8920',
      'jellyfin, proxy',
      '3 days',
    ]);

    presented('learning');
    await flushPromises();
    expect(card.find('dl').exists()).toBe(false);
  });

  it('shows none of it at Learning, the presentation for words only', async () => {
    presented('learning');
    const card = await mountSuspended(MagiciansServiceCard, { props: { service } });
    expect(card.find('dl').exists()).toBe(false);
    expect(card.text()).not.toContain('8096');
  });

  it('leaves out each fact nothing reports, and the uptime of a SERVICE that is not running', async () => {
    presented('professional');
    const card = await mountSuspended(MagiciansServiceCard, {
      props: { service: { ...service, state: 'stopped', images: undefined, containers: [] } },
    });
    expect(card.findAll('dt').map((dt) => dt.text())).toEqual(['Ports']);
    const bare = await mountSuspended(MagiciansServiceCard, {
      props: { service: { name: 'Worker', project: 'Work', state: 'running' } },
    });
    expect(bare.find('dl').exists()).toBe(false);
  });

  it.each([
    ['2026-11-30T10:29:30Z', 'Less than a minute'],
    ['2026-11-30T10:29:00Z', '1 minute'],
    ['2026-11-30T08:00:00Z', '2 hours'],
    ['2026-11-29T10:00:00Z', '1 day'],
  ])('says an uptime from %s as %s', async (runningSince, said) => {
    presented('professional');
    const card = await mountSuspended(MagiciansServiceCard, {
      props: { service: { name: 'Worker', project: 'Work', state: 'running', runningSince } },
    });
    expect(card.find('dd').text()).toBe(said);
  });
});

describe('MagiciansServiceList', () => {
  const services: ServiceInfo[] = [
    { name: 'A', project: 'Home', state: 'running' },
    { name: 'B', project: 'Home', state: 'broken' },
    { name: 'C', project: 'Work', state: 'stopped' },
    { name: 'D', project: 'Work', state: 'broken' },
    { name: 'E', project: 'Work', state: 'running' },
  ];

  it('shows skeletons in place of the summary and the cards while it loads', async () => {
    const list = await mountSuspended(MagiciansServiceList, {
      props: { services, projects: [{ name: 'Home', title: 'Home' }], loading: true },
    });
    expect(list.find('[data-testid=services-loading]').exists()).toBe(true);
    expect(list.findAll('.animate-pulse')).toHaveLength(4);
    expect(list.findAllComponents(MagiciansServiceCard)).toHaveLength(0);
    expect(list.text()).not.toContain('SERVICEs running');
    expect(list.text()).not.toContain('No SERVICEs installed yet');
  });

  it('summarises and lists everything first', async () => {
    const list = await mountSuspended(MagiciansServiceList, { props: { services } });
    expect(list.text()).toContain('2 SERVICEs running, 2 broken');
    expect(list.findAllComponents(MagiciansServiceCard)).toHaveLength(5);
    expect(list.findAll('button').map((button) => button.attributes('title'))).toEqual(
      expect.arrayContaining([
        'Shows every SERVICE, running or not',
        'Shows only the SERVICEs that are running',
      ]),
    );
  });

  it('says "needs" for one SERVICE that is broken', async () => {
    const list = await mountSuspended(MagiciansServiceList, {
      props: { services: services.slice(0, 2) },
    });
    expect(list.text()).toContain('1 SERVICE running, 1 broken');
  });

  it('leaves attention out when nothing is broken', async () => {
    const list = await mountSuspended(MagiciansServiceList, {
      props: { services: [services[0]!] },
    });
    expect(list.text()).toContain('1 SERVICE running');
    expect(list.text()).not.toContain('broken');
  });

  it('filters to running and back to all', async () => {
    const list = await mountSuspended(MagiciansServiceList, { props: { services } });
    const [all, running] = list.findAll('button');
    await running!.trigger('click');
    expect(list.findAllComponents(MagiciansServiceCard)).toHaveLength(2);
    await all!.trigger('click');
    expect(list.findAllComponents(MagiciansServiceCard)).toHaveLength(5);
  });

  it('groups the SERVICEs by PROJECT, in the order given, named for people', async () => {
    const list = await mountSuspended(MagiciansServiceList, {
      props: {
        services,
        projects: [
          { name: 'Work', title: 'My Work' },
          { name: 'Home', title: 'My Home' },
          { name: 'Garden', title: 'The Garden' },
        ],
      },
    });
    const groups = list.findAll('[data-testid=project-group]');
    expect(groups.map((group) => group.find('h3').text())).toEqual([
      'My Work',
      'My Home',
      'The Garden',
    ]);
    expect(groups.map((group) => group.findAllComponents(MagiciansServiceCard).length)).toEqual([
      3, 2, 0,
    ]);
    expect(groups[0]!.attributes('aria-labelledby')).toBe(groups[0]!.find('h3').attributes('id'));
    expect(groups[2]!.text()).toContain('No SERVICEs installed yet');
    await list.findAll('button')[1]!.trigger('click');
    expect(groups[1]!.findAllComponents(MagiciansServiceCard)).toHaveLength(1);
    expect(groups[0]!.text()).toContain('E');
  });

  it('gives a PROJECT it was not given a group of its own, by its name', async () => {
    const list = await mountSuspended(MagiciansServiceList, {
      props: { services, projects: [{ name: 'Home', title: 'My Home' }] },
    });
    const titles = list
      .findAll('[data-testid=project-group] > div > h3')
      .map((each) => each.text());
    expect(titles).toEqual(['My Home', 'Work']);
  });

  it('says so when no SERVICE of a PROJECT is running, and puts what it offers by its heading', async () => {
    const list = await mountSuspended(MagiciansServiceList, {
      props: { services: [services[2]!], projects: [{ name: 'Work', title: 'Work' }] },
      slots: { project: ({ project }: { project: string }) => `actions for ${project}` },
    });
    expect(list.text()).toContain('actions for Work');
    await list.findAll('button')[1]!.trigger('click');
    expect(list.text()).toContain('None of its SERVICEs is running.');
  });

  it('says so when there is nothing to list', async () => {
    const list = await mountSuspended(MagiciansServiceList, { props: { services: [] } });
    expect(list.text()).toContain('No SERVICEs installed yet');
  });
});

describe('MagiciansCatalogCard', () => {
  const props = {
    name: 'Ai@Home',
    description: 'Host models',
    version: '0.1.0',
    icon: 'i-lucide-brain',
  };

  it('emits install from an available card', async () => {
    const card = await mountSuspended(MagiciansCatalogCard, {
      props: { ...props, status: 'available' },
    });
    expect(card.find('button').attributes('title')).toBe('Sets up Ai@Home on this install');
    await card.find('button').trigger('click');
    expect(card.emitted('install')).toHaveLength(1);
  });

  it('shows no icon where it is given none, and no marks', async () => {
    const card = await mountSuspended(MagiciansCatalogCard, {
      props: { name: 'Ai@Home', description: 'Host models', status: 'available' },
    });
    expect(card.find('.iconify').exists()).toBe(false);
    expect(card.find('ul').exists()).toBe(false);
  });

  it('names what its button does', async () => {
    const card = await mountSuspended(MagiciansCatalogCard, {
      props: { ...props, status: 'available', action: 'Set it up' },
    });
    expect(card.find('button').text()).toBe('Set it up');
  });

  it('shows installed without a button', async () => {
    const card = await mountSuspended(MagiciansCatalogCard, {
      props: { ...props, status: 'installed' },
    });
    expect(card.text()).toContain('Installed');
    expect(card.find('button').exists()).toBe(false);
  });

  it('shows its own buttons in place of the install button and the badge', async () => {
    const card = await mountSuspended(MagiciansCatalogCard, {
      props: { ...props, status: 'installed' },
      slots: { actions: () => h('button', 'Uninstall Ai@Home') },
    });
    expect(card.text()).toContain('0.1.0');
    expect(card.find('button').text()).toBe('Uninstall Ai@Home');
    expect(card.text()).not.toContain('Installed');
  });
});

describe('links a page must not follow', () => {
  const unsafe = 'javascript:alert(1)';

  it('shows a list item with an unsafe link as plain text', async () => {
    const list = await mountSuspended(MagiciansWidgetList, {
      props: { data: { items: [{ label: 'Open', href: unsafe }] } },
    });
    expect(list.text()).toContain('Open');
    expect(list.find('a').exists()).toBe(false);
  });

  it('disables a link widget with an unsafe link', async () => {
    const link = await mountSuspended(MagiciansWidgetLink, {
      props: { data: { href: unsafe, label: 'Open' } },
    });
    expect(link.text()).toContain('Open');
    expect(link.html()).not.toContain('javascript:');
    expect(link.find('button').attributes()).toMatchObject({
      'aria-disabled': 'true',
      title: "This link isn't one The Trunk can open safely",
    });
    expect(link.find('button').attributes('disabled')).toBeUndefined();
  });

  it("disables a widget card's link when it is unsafe", async () => {
    const widget: Widget = { ...base, link: unsafe, kind: 'stat', data: { value: 1 } };
    const card = await mountSuspended(MagiciansWidgetCard, { props: { widget } });
    expect(card.html()).not.toContain('javascript:');
  });

  it("disables a SERVICE card's dashboard and app links when they are unsafe", async () => {
    const service: ServiceInfo = {
      name: 'Jellyfin',
      project: 'Home',
      state: 'running',
      dashboard: unsafe,
      links: [
        { title: 'Admin', url: unsafe },
        { title: 'Files', url: 'https://files.example.test/' },
      ],
    };
    const card = await mountSuspended(MagiciansServiceCard, { props: { service } });
    expect(card.html()).not.toContain('javascript:');
    expect(
      card.findAll('button').map((button) => [button.text(), button.attributes('aria-disabled')]),
    ).toEqual([
      ['Open dashboard', 'true'],
      ['Open Admin', 'true'],
    ]);
    for (const button of card.findAll('button')) {
      expect(button.attributes('title')).toBe("This link isn't one The Trunk can open safely");
      expect(button.attributes('disabled')).toBeUndefined();
    }
    expect(card.find('a').attributes()).toMatchObject({
      href: 'https://files.example.test/',
      target: 'trunk-files',
      title: 'Opens https://files.example.test/',
    });
  });

  it('shows a to-do with an unsafe link as plain text, and keeps a desktop step', async () => {
    const unsafeTodo: Todo = {
      id: 'domain',
      title: 'Apply the domain',
      for: { group: 'admins' },
      project: 'trunk',
      link: unsafe,
    };
    const refused = await mountSuspended(MagiciansTodoItem, { props: { todo: unsafeTodo } });
    expect(refused.text()).toContain('Apply the domain');
    expect(refused.find('a').exists()).toBe(false);

    const step = await mountSuspended(MagiciansTodoItem, {
      props: { todo: { ...unsafeTodo, link: 'magicians-trunk://apply-domain' } },
    });
    expect(step.find('a').attributes('href')).toBe('magicians-trunk://apply-domain');
  });

  it('refuses what is not a link at all', async () => {
    const list = await mountSuspended(MagiciansWidgetList, {
      props: { data: { items: [{ label: 'Open', href: 'not a link' }] } },
    });
    expect(list.find('a').exists()).toBe(false);
  });
});
