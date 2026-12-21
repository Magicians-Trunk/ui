/** Where an app imports the layer's `app` folder from. */
const LAYER = '@magicians/ui/app/';

/**
 * The parameters of an example's story, which show its code in the Code panel.
 *
 * @param code - The example's own source.
 * @param folder - The folder under `app` that holds the example, such as `menus`.
 */
export const exampleOf = (code: string, folder: string) => ({
  controls: { disable: true },
  docs: { codePanel: true, source: { code: asInAnApp(code, folder), language: 'html' } },
});

/** An example's source with each path into the layer as an app writes it. */
export const asInAnApp = (code: string, folder: string) =>
  code.replaceAll(
    /(?<= from ')\.{1,2}\/[^']+/g,
    (path) => LAYER + new URL(path, `file:///${folder}/`).pathname.slice(1),
  );
