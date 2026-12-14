import { mountSuspended } from '@nuxt/test-utils/runtime';
import axe from 'axe-core';
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import type { Component } from 'vue';
import { UApp } from '#components';
import MagiciansAiSpendPanel from '../app/components/MagiciansAiSpendPanel.vue';
import MagiciansAiToggle from '../app/components/MagiciansAiToggle.vue';
import MagiciansCatalogCard from '../app/components/MagiciansCatalogCard.vue';
import MagiciansDashboardShell from '../app/components/MagiciansDashboardShell.vue';
import MagiciansPageHeader from '../app/components/MagiciansPageHeader.vue';
import MagiciansReasonButton from '../app/components/MagiciansReasonButton.vue';
import MagiciansServiceList from '../app/components/MagiciansServiceList.vue';
import MagiciansTodoPanel from '../app/components/MagiciansTodoPanel.vue';
import MagiciansWidgetCard from '../app/components/MagiciansWidgetCard.vue';

/**
 * axe's rules that read the DOM alone: every button and link has a name, nothing interactive sits
 * inside another, and ARIA is used as written. Colour contrast needs a real browser, so it is not
 * here.
 */
const rules = [
  'button-name',
  'link-name',
  'nested-interactive',
  'aria-allowed-attr',
  'aria-allowed-role',
  'aria-required-attr',
  'aria-valid-attr',
  'aria-valid-attr-value',
  'list',
  'listitem',
  'th-has-data-cells',
];

async function violations(component: Component, props: Record<string, unknown>) {
  const mounted = await mountSuspended(component, { props, attachTo: document.body });
  const { violations: found } = await axe.run(mounted.element, {
    runOnly: { type: 'rule', values: rules },
  });
  mounted.unmount();
  return found.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html).join(', ')}`);
}

/** The shell, given the props that the wrapper below gets, unchecked. */
const shell: Component = MagiciansDashboardShell;

/** The shell in `UApp`, as the apps show it, with its tooltip's provider. */
const shellInApp = defineComponent(
  (_, { attrs }) =>
    () =>
      h(UApp, null, () => h(shell, attrs)),
);

describe('the shared dashboard components, by axe', () => {
  it.each([
    [
      'the shell',
      shellInApp,
      {
        title: 'Secrets',
        items: [[{ label: 'Home', to: '/' }]],
        links: [{ title: 'OpenBao', url: 'https://openbao.example.test/ui/' }],
        launcher: 'https://launcher.example.test:9443/',
      },
    ],
    [
      'the shell with its wizards',
      shellInApp,
      {
        title: 'Workgraph Service',
        items: [[{ label: 'Initiatives', to: '/' }]],
        wizards: [
          { label: 'Create an initiative', to: '/wizards/a' },
          {
            label: 'Archive an initiative',
            to: '/wizards/b',
            'aria-disabled': 'true',
            title: 'Sign in to archive an initiative',
          },
        ],
      },
    ],
    ['a page header', MagiciansPageHeader, { title: 'PROJECTs', description: 'Folders' }],
    [
      'the SERVICE list',
      MagiciansServiceList,
      {
        services: [
          { name: 'Jellyfin', project: 'home', state: 'running', cpu: 'high', dashboard: '/' },
          { name: 'Sonarr', project: 'home', state: 'broken' },
        ],
      },
    ],
    [
      'the to-do panel',
      MagiciansTodoPanel,
      {
        todos: [{ id: 't1', title: 'Approve', for: { person: 'ann' }, project: 'home', link: '/' }],
      },
    ],
    [
      'a widget',
      MagiciansWidgetCard,
      { widget: { id: 'w1', title: 'Disk', link: '/', kind: 'stat', data: { value: 7 } } },
    ],
    [
      'a catalog card',
      MagiciansCatalogCard,
      { name: 'Ai@Home', description: 'Models', status: 'available' },
    ],
    [
      'a button that says why it cannot be used',
      MagiciansReasonButton,
      { label: 'Add it', reason: 'Fill in the fields above first' },
    ],
    ['the AI toggle', MagiciansAiToggle, { state: 'on' }],
    ['the AI toggle while it loads', MagiciansAiToggle, { state: 'loading' }],
    [
      'the AI toggle for someone who cannot use it',
      MagiciansAiToggle,
      { state: 'on', unavailable: 'Only an install admin can turn AI off.' },
    ],
    [
      'the AI spend panel, each day',
      MagiciansAiSpendPanel,
      {
        totalUsd: 1,
        groupedBy: 'model',
        rows: [{ name: 'm', calls: 1, costUsd: 1 }],
        daily: [{ day: '2026-11-01', costUsd: 1 }],
      },
    ],
  ])('finds nothing wrong with %s', async (_, component, props) => {
    expect(await violations(component, props)).toEqual([]);
  });

  it('would catch a button with no name', async () => {
    const unnamed = defineComponent(() => () => h('div', [h('button')]));
    expect(await violations(unnamed, {})).toEqual(['button-name: <button></button>']);
  });
});
