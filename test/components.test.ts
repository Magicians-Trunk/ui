import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import MagiciansPageHeader from '../app/components/MagiciansPageHeader.vue';
import MagiciansStatusBadge from '../app/components/MagiciansStatusBadge.vue';
import MagiciansAiSpendDays from '../app/components/MagiciansAiSpendDays.vue';
import MagiciansAiSpendPanel from '../app/components/MagiciansAiSpendPanel.vue';

describe('MagiciansPageHeader', () => {
  it('renders title, optional description and slots', async () => {
    const header = await mountSuspended(MagiciansPageHeader, {
      props: { title: 'Registry', description: 'All services' },
      slots: { meta: () => 'meta-slot', actions: () => 'action-slot' },
    });
    expect(header.find('h2').text()).toBe('Registry');
    expect(header.text()).toContain('All services');
    expect(header.text()).toContain('meta-slot');
    expect(header.text()).toContain('action-slot');
  });

  it('omits the description and the actions when not given', async () => {
    const header = await mountSuspended(MagiciansPageHeader, { props: { title: 'Bare' } });
    expect(header.find('p').exists()).toBe(false);
    expect(header.findAll('header > div')).toHaveLength(1);
  });
});

describe('MagiciansStatusBadge', () => {
  it.each([
    ['running', 'Running', 'text-success'],
    ['starting', 'Starting up', 'text-info'],
    ['stopped', 'Stopped', 'text-default'],
    ['broken', 'Broken', 'text-error'],
    ['error', 'Not answering', 'text-error'],
    ['done', 'Done', 'text-success'],
    ['in_progress', 'In progress', 'text-info'],
    ['planned', 'Planned', 'text-default'],
    ['something-new', 'something-new', 'text-warning'],
  ])('says %s as %s, coloured %s', async (state, label, textClass) => {
    const badge = await mountSuspended(MagiciansStatusBadge, { props: { state } });
    expect(badge.text()).toBe(label);
    expect(badge.html()).toContain(textClass);
  });

  it('says its label in place of the state, coloured by the state', async () => {
    const badge = await mountSuspended(MagiciansStatusBadge, {
      props: { state: 'running', label: 'Running' },
    });
    expect(badge.text()).toBe('Running');
    expect(badge.html()).toContain('text-success');
  });
});

describe('MagiciansAiSpendPanel', () => {
  it('shows the total, each group and each key against its budget', async () => {
    const panel = await mountSuspended(MagiciansAiSpendPanel, {
      props: {
        totalUsd: 12.5,
        groupedBy: 'person',
        rows: [{ name: 'ann@example.test', calls: 3, costUsd: 12.5 }],
        budgets: [
          { alias: 'trunk', spendUsd: 0.5, budgetUsd: 5 },
          { alias: 'project-garden', spendUsd: 19, budgetUsd: 20 },
          { alias: 'project-kitchen', spendUsd: 15, budgetUsd: 20 },
          { alias: 'ann-claude-code', spendUsd: 0.25, budgetUsd: null },
          { alias: 'zero', spendUsd: 0, budgetUsd: 0 },
        ],
      },
    });
    expect(panel.find('[data-total]').text()).toBe('$12.50');
    expect(panel.text()).toContain('By person');
    expect(panel.text()).toContain('3 calls · $12.50');
    expect(panel.text()).toContain('$0.25, no budget');
    expect(panel.text()).toContain('$19.00 of $20.00');
    expect(panel.findAll('[data-budget]')).toHaveLength(5);
    expect(panel.findAll('[role="progressbar"]')).toHaveLength(3);
  });

  it("shows a row's label in place of its name, keeping the name to hover", async () => {
    const panel = await mountSuspended(MagiciansAiSpendPanel, {
      props: {
        totalUsd: 1,
        groupedBy: 'model',
        rows: [{ name: 'bedrock/x', label: 'X · AWS Bedrock', calls: 1, costUsd: 1 }],
      },
    });
    const name = panel.find('li span');
    expect(name.text()).toBe('X · AWS Bedrock');
    expect(name.attributes('title')).toBe('bedrock/x');
  });

  it('says when there are no calls yet', async () => {
    const panel = await mountSuspended(MagiciansAiSpendPanel, {
      props: { totalUsd: 0, rows: [], groupedBy: 'model' },
    });
    expect(panel.text()).toContain('No AI calls yet.');
    expect(panel.text()).toContain('$0.00');
    expect(panel.find('[data-daily]').exists()).toBe(false);
  });

  it("draws each day's cost against the priciest day, and lists the days for a screen reader", async () => {
    const panel = await mountSuspended(MagiciansAiSpendPanel, {
      props: {
        totalUsd: 3,
        rows: [],
        groupedBy: 'model',
        daily: [
          { day: '2026-10-30', costUsd: 1 },
          { day: '2026-10-31', costUsd: 0 },
          { day: '2026-11-01', costUsd: 2 },
        ],
      },
    });
    const bars = panel.findAll('[data-bar]');
    expect(bars.map((bar) => bar.attributes('style'))).toEqual([
      'height: 50%;',
      'height: 0%;',
      'height: 100%;',
    ]);
    expect(bars[0]!.attributes('title')).toBe('Oct 30: $1.00');
    expect(panel.find('[data-daily]').text()).toContain('Oct 30');
    expect(panel.find('[data-daily]').text()).toContain('Nov 1');
    expect(panel.findAll('tbody tr').map((row) => row.text())).toEqual([
      'Oct 30$1.00',
      'Oct 31$0.00',
      'Nov 1$2.00',
    ]);
  });

  it('draws no bars on days that cost nothing, and says when there are no days', async () => {
    const quiet = await mountSuspended(MagiciansAiSpendDays, {
      props: { days: [{ day: '2026-11-01', costUsd: 0 }] },
    });
    expect(quiet.find('[data-bar]').attributes('style')).toBe('height: 0%;');
    const none = await mountSuspended(MagiciansAiSpendDays, { props: { days: [] } });
    expect(none.text()).toBe('No AI spend to show yet.');
  });

  it('holds the place of the days with a skeleton while they load', async () => {
    const panel = await mountSuspended(MagiciansAiSpendPanel, {
      props: { totalUsd: 0, rows: [], groupedBy: 'model', daily: 'loading' },
    });
    expect(panel.find('[data-daily]').text()).toContain('Each day');
    expect(panel.find('[data-daily] [data-bar]').exists()).toBe(false);
    expect(panel.find('[data-daily] .animate-pulse').exists()).toBe(true);
  });
});
