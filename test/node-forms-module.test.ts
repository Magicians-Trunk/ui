import { expect, it, vi } from 'vitest';
import nodeForms from '../node-forms-module.ts';

interface Template {
  filename: string;
  write: boolean;
  getContents: () => string;
}
const templates = vi.hoisted((): Template[] => []);
vi.mock('nuxt/kit', () => ({
  addTemplate: (template: Template) => templates.push(template),
  defineNuxtModule: ({ setup }: { setup: unknown }) => setup,
}));

it.each([
  [false, '/app/node-editor/node-settings.ts";'],
  [true, '/app/node-editor/node-settings-later.ts";'],
])('gives the node editor its forms, apart: %s', async (formsApart, file) => {
  await nodeForms({ formsApart }, expect.anything());
  const { getContents, ...template } = templates.at(-1)!;
  expect(template).toEqual({ filename: 'node-settings.ts', write: true });
  expect(getContents()).toContain(file);
});
