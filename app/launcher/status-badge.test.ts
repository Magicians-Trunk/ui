import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import MagiciansStatusBadge from './MagiciansStatusBadge.vue';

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
