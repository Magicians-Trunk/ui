import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansReader from './MagiciansReader.vue';

const meta: Meta<typeof MagiciansReader> = {
  title: 'Tree and reader/MagiciansReader',
  component: MagiciansReader,
  args: {
    name: 'Help',
    pagesPanel: {
      label: 'Pages',
      shows: 'Shows the list of pages',
      says: 'Brings back Pages',
      said: 'the list of pages',
    },
    page: 'Compiling',
    pageShows: 'Shows Compiling',
  },
};
export default meta;

const PAGE = `
  <article class="min-h-0 flex-1 overflow-auto">
    <div class="page">
      <h1>Compiling</h1>
      <p>A compile writes the project as one document, in the format its settings choose.</p>
      <h2>Formats</h2>
      <ul><li>Markdown</li><li>PDF</li><li>A website</li></ul>
      <p>Each format keeps its own <a href="#formats">settings</a> and <code>styles</code>.</p>
      <pre><code>scriv-tools compile --format markdown</code></pre>
    </div>
  </article>`;

/** Help in an app: a plain name, and no panel of headings. */
export const Help: StoryObj<typeof MagiciansReader> = {
  render: (args) => ({
    components: { MagiciansReader },
    setup: () => ({ args }),
    template: `
      <MagiciansReader v-bind="args">
        <template #pages><p class="text-sm">The list of pages</p></template>
        ${PAGE}
      </MagiciansReader>`,
  }),
};

/** Several open pages, each with a tab. The first one stays. */
export const OpenPages: StoryObj<typeof MagiciansReader> = {
  ...Help,
  args: {
    openPages: {
      label: 'Open pages',
      active: 'compiling',
      tabs: [
        { id: 'start', title: 'Start here', says: 'Shows Start here' },
        { id: 'compiling', title: 'Compiling', says: 'Shows Compiling', closable: true },
      ],
    },
  },
};

/** A docs site: its name a link home, its controls in the title bar, and the page's headings. */
export const Main: StoryObj<typeof MagiciansReader> = {
  args: {
    name: 'GrimSpec',
    contentsPanel: {
      label: 'On this page',
      shows: 'Shows the headings of the page',
      says: 'Brings back On this page',
      said: 'the headings',
    },
  },
  render: (args) => ({
    components: { MagiciansReader },
    setup: () => ({ args }),
    template: `
      <MagiciansReader v-bind="args">
        <template #name>
          <a href="#" class="truncate text-xs font-medium" title="Opens the first page">{{ args.name }}</a>
        </template>
        <template #title-bar>
          <button type="button" class="px-2 text-xs" title="Searches the pages">Search</button>
        </template>
        <template #pages><p class="text-sm">The list of pages</p></template>
        ${PAGE}
        <template #contents><p class="text-sm">Formats</p></template>
      </MagiciansReader>`,
  }),
};

/** A page with panels of its own: one beyond the page, and one along the bottom, folded. Drag a tab to move it. */
export const OwnPanels: StoryObj<typeof MagiciansReader> = {
  args: {
    panels: [
      {
        id: 'download',
        place: 'side',
        label: 'Download',
        shows: 'Shows the downloads',
        says: 'Brings back Download',
        said: 'the downloads',
      },
      {
        id: 'tools',
        place: 'bottom',
        folded: true,
        label: 'Tools',
        shows: 'Shows the tools',
        says: 'Brings back Tools',
        said: 'the tools',
      },
    ],
  },
  render: (args) => ({
    components: { MagiciansReader },
    setup: () => ({ args }),
    template: `
      <MagiciansReader v-bind="args">
        <template #pages><p class="text-sm">The list of pages</p></template>
        ${PAGE}
        <template #panel="{ id }"><p class="text-sm">What {{ id }} holds</p></template>
      </MagiciansReader>`,
  }),
};
