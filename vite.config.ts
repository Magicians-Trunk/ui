import { defineConfig } from 'vite-plus';
import { checkTasks } from '@magicians/config/check-tasks';
import { fmt } from '@magicians/config/format';
import { lint } from '@magicians/config/lint';

const checks = checkTasks(
  import.meta.dirname,
  {
    build: 'storybook build -o storybook-static',
    typecheck: ['nuxt typecheck .playground', 'tsc -p tsconfig.desktop.json'],
    test: {},
    lint: 'vp lint',
  },
  {
    generated: ['storybook-static'],
  },
);

/**
 * The task that writes the playground's `.nuxt`, where the lint's types, the reference and
 * Storybook's docgen read their tsconfig. The cache can't restore `.nuxt`, so it runs each time.
 */
const prepared = ['prepare:playground'];

/**
 * This package's checks, as Vite Tasks cached on what they read, and its lint and format rules.
 * Its tasks, not an install, prepare the playground, since an app's install of the layer has no
 * devDependencies, and the playground loads one.
 */
export default defineConfig({
  lint: {
    ...lint,
    overrides: [
      ...lint.overrides,
      {
        // JSON Forms renderers declare their props at runtime, with
        // `defineProps(rendererProps())`, which this rule cannot see.
        files: ['app/jsonforms/*.vue'],
        rules: { 'vue/valid-define-props': 'off' },
      },
    ],
  },
  fmt,
  run: {
    tasks: {
      ...checks,
      'prepare:playground': { command: 'nuxt prepare .playground', cache: false },
      build: { ...checks.build, dependsOn: prepared },
      lint: { ...checks.lint, dependsOn: prepared },
      'docs:reference': { command: 'typedoc', cache: false, dependsOn: prepared },
      storybook: { command: 'storybook dev -p 6006', cache: false, dependsOn: prepared },
    },
  },
});
