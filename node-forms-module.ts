import { fileURLToPath } from 'node:url';
import { addTemplate, defineNuxtModule } from 'nuxt/kit';

/**
 * What an app sets under `nodeEditor` in its `nuxt.config.ts`.
 *
 * @public
 */
export interface NodeEditorOptions {
  /**
   * Whether the forms of the nodes' settings load apart from the node editor, once a node shows its
   * settings. An app whose nodes seldom have settings turns it on, and its page then loads less.
   */
  formsApart: boolean;
}

/** The module of the layer that has the forms of settings, for each value of `formsApart`. */
const formsFile = (apart: boolean) =>
  fileURLToPath(
    new URL(`./app/node-editor/node-settings${apart ? '-later' : ''}.ts`, import.meta.url),
  );

/** Writes `#build/node-settings`, which the node editor takes the forms of its nodes' settings from. */
export default defineNuxtModule<NodeEditorOptions>({
  // Nuxt takes the type of the options from the module that the name leads to.
  meta: { name: '@magicians/ui/node-forms-module', configKey: 'nodeEditor' },
  defaults: { formsApart: false },
  setup({ formsApart }) {
    addTemplate({
      filename: 'node-settings.ts',
      write: true,
      getContents: () => `export * from ${JSON.stringify(formsFile(formsApart))};\n`,
    });
  },
});
