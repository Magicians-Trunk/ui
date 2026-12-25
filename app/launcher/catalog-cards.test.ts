/** The App Card and the Package Card of a catalog, and the widget on a SERVICE's card. */
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vite-plus/test';
import { h } from 'vue';
import type { ServiceInfo, Widget } from './launcher.ts';
import MagiciansAppCard from './MagiciansAppCard.vue';
import MagiciansPackageCard from './MagiciansPackageCard.vue';
import MagiciansServiceCard from './MagiciansServiceCard.vue';

const item = {
  name: 'Wiki',
  description: 'Pages that a team writes together',
  version: '2.0.0',
  status: 'available' as const,
  source: 'open-source' as const,
};

describe.each([
  { kind: 'App', Card: MagiciansAppCard, icon: 'app-window' },
  { kind: 'Package', Card: MagiciansPackageCard, icon: 'package' },
])('the $kind Card', ({ Card, icon }) => {
  type Props = InstanceType<typeof Card>['$props'];
  const mountCard = (props: Partial<Props> = {}, slots = {}) =>
    mountSuspended(Card, { props: { ...item, ...props }, slots });
  const marksOf = (card: Awaited<ReturnType<typeof mountCard>>) =>
    card.findAll('li').map((mark) => mark.text());

  it('says where the work comes from', async () => {
    expect(marksOf(await mountCard())).toEqual(['Open Source Package']);
    expect(marksOf(await mountCard({ source: 'ours' }))).toEqual(['Our Package']);
  });

  it('says that it includes payments or AI features, where it does', async () => {
    expect(marksOf(await mountCard({ payments: true }))).toEqual([
      'Open Source Package',
      'Includes Payments',
    ]);
    expect(marksOf(await mountCard({ source: 'ours', payments: true, ai: true }))).toEqual([
      'Our Package',
      'Includes Payments',
      'Includes AI Features',
    ]);
  });

  it('shows what it is, with an icon of its kind where it has none', async () => {
    const card = await mountCard();
    for (const said of [item.name, item.description, item.version]) {
      expect(card.text()).toContain(said);
    }
    expect(card.get('.iconify').classes()).toContain(`i-lucide:${icon}`);
    const own = await mountCard({ icon: 'i-lucide-book-open' });
    expect(own.get('.iconify').classes()).toContain('i-lucide:book-open');
  });

  it('asks for the install, or says that it is installed', async () => {
    const card = await mountCard({ action: 'Set it up' });
    expect(card.get('button').text()).toBe('Set it up');
    await card.get('button').trigger('click');
    expect(card.emitted('install')).toHaveLength(1);
    const installed = await mountCard({ status: 'installed' });
    expect(installed.find('button').exists()).toBe(false);
    expect(installed.text()).toContain('Installed');
  });

  it("shows the app's own buttons in place of its own", async () => {
    const card = await mountCard({}, { actions: () => h('button', 'Uninstall Wiki') });
    expect(card.findAll('button').map((button) => button.text())).toEqual(['Uninstall Wiki']);
  });
});

describe('the widget on a SERVICE card', () => {
  const dashboard = 'https://jf.example.test/';
  const service: ServiceInfo = { name: 'Jellyfin', project: 'Home', state: 'running', dashboard };
  const widget: Widget = {
    id: 'plays',
    title: 'Plays today',
    kind: 'stat',
    data: { value: 7, label: 'since midnight' },
  };
  const mountCard = (props: Partial<ServiceInfo> = {}) =>
    mountSuspended(MagiciansServiceCard, { props: { service: { ...service, ...props } } });
  const linkIn = (card: Awaited<ReturnType<typeof mountCard>>) =>
    card.find('[aria-label="Open Plays today"]');

  it('shows its title and its body, and nothing where the SERVICE has none', async () => {
    const card = await mountCard({ widget });
    expect(card.get('h4').text()).toBe('Plays today');
    expect(card.text()).toContain('since midnight');
    expect((await mountCard()).find('h4').exists()).toBe(false);
  });

  it('has a link of its own only where it leads somewhere else than the dashboard', async () => {
    expect(linkIn(await mountCard({ widget })).exists()).toBe(false);
    expect(linkIn(await mountCard({ widget: { ...widget, link: dashboard } })).exists()).toBe(
      false,
    );
    const link = 'https://jf.example.test/plays';
    expect(linkIn(await mountCard({ widget: { ...widget, link } })).attributes()).toMatchObject({
      href: link,
      title: `Opens ${link}`,
    });
  });

  it('does not follow a link that is not safe, and says why', async () => {
    const own = linkIn(await mountCard({ widget: { ...widget, link: 'javascript:alert(1)' } }));
    expect(own.attributes('href')).toBeUndefined();
    expect(own.attributes()).toMatchObject({
      'aria-disabled': 'true',
      title: "This link isn't one The Trunk can open safely",
    });
  });
});
