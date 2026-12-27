<script setup lang="ts">
import type {
  JsonFormsI18nState,
  JsonSchema,
  UISchemaElement,
  ValidationMode,
} from '@jsonforms/core';
import { Generate, isVisible } from '@jsonforms/core';
import { JsonForms } from '@jsonforms/vue';
import type { JsonFormsChangeEvent } from '@jsonforms/vue';
import { checksKey, noWizardQuery, wizardQueryKey } from './ask-when.ts';
import type { WizardQuery } from './ask-when.ts';
import { folderBrowserKey, noFolderBrowser } from './folder-browser.ts';
import type { FolderBrowser } from './folder-browser.ts';
import { controlsIn } from './form-controls.ts';
import { keptRowsKey, rowProblems } from './key-value-rows.ts';
import type { Row } from './key-value-rows.ts';
import { lastStepKey } from './last-step.ts';
import { nativeControlsKey } from './native.ts';
import { problemKeyword } from './problems.ts';
import { magiciansRenderers } from './renderers.ts';
import { sendReason } from './send-reason.ts';
import { ajvWithTextLengths } from './text-length.ts';
import { textCountsKey } from './text-counts.ts';
import { computed, inject, provide, reactive, shallowRef, watch } from 'vue';

/**
 * A JSON Forms form on Nuxt UI: a wizard's request schema with its `x-trunk-wizard` UI schema.
 * `browseFolders` lists folders for its folder fields, through the query each one names, and
 * `askQuery` runs the query a field's `askWhen` names. While one runs, `checking` says what it
 * checks, for the wizard's button to wait with. `reason` says why the person can't send the form,
 * in the person's words ("Up to 140 characters"), when its first such error has them. In a
 * desktop app, `native` draws the system's own select, tick box and number field in place of Nuxt
 * UI's, as the frontend standard asks. A SERVICE's dashboard is a web page, and keeps Nuxt UI's.
 * `words` gives the words for each step and field by the key JSON Forms asks for
 * (`compile.making.label`), and `lastStep` opens a wizard already set up on its last step.
 */
const props = defineProps<{
  schema: JsonSchema;
  /**
   * The form's data. The form reports its data at each change through `update:data`, the
   * first change as it opens included, so `v-model:data` holds what the form sends.
   */
  data?: unknown;
  uischema?: UISchemaElement;
  browseFolders?: FolderBrowser;
  askQuery?: WizardQuery;
  /** The page sends the form: nothing in it can change. */
  disabled?: boolean;
  /** The form is in a desktop app's window, and draws the system's own controls. */
  native?: boolean;
  /** The words for a key JSON Forms asks for (`compile.making.label`), or none for its own. */
  words?: (key: string) => string | undefined;
  /** A wizard opens on its last step, as one already set up does. */
  lastStep?: boolean;
  /**
   * How JSON Forms checks the data: `NoValidation` for a page whose Content-Security-Policy
   * forbids `unsafe-eval`, as a desktop app's does, where Ajv cannot compile the schema.
   */
  validationMode?: ValidationMode;
}>();
provide(lastStepKey, Boolean(props.lastStep));
/** JSON Forms' translator: the words `words` has for a key, else JSON Forms' own. */
function translate(key: string, own: string): string;
function translate(key: string, own?: string): string | undefined;
function translate(key: string, own?: string) {
  return props.words?.(key) ?? own;
}
const i18n: JsonFormsI18nState = { translate };
/** JSON Forms' check, which counts each `x-trunk-length` with the counts the app provides. */
const ajv = ajvWithTextLengths(inject(textCountsKey, {}));
provide(
  nativeControlsKey,
  computed(() => props.native),
);
provide(folderBrowserKey, (operation, path) =>
  (props.browseFolders ?? noFolderBrowser)(operation, path),
);
provide(wizardQueryKey, (operation, input) => (props.askQuery ?? noWizardQuery)(operation, input));
const checks = reactive(new Map<string, string>());
provide(checksKey, checks);
const checking = defineModel<string | undefined>('checking');
watch(
  () => [...checks.values()][0],
  (now) => (checking.value = now),
  { immediate: true },
);
const emit = defineEmits<{ 'update:data': [data: unknown] }>();
const errors = defineModel<JsonFormsChangeEvent['errors']>('errors', { default: () => [] });
const reason = defineModel<string | undefined>('reason');

/** The rows that the person changed in the form's key and value fields. */
const kept = reactive(new Map<string, Row[]>());
provide(keptRowsKey, kept);
/** The form's data and what JSON Forms' own check found, at the last change. */
const now = shallowRef<JsonFormsChangeEvent>({ data: props.data, errors: [] });
/** The form's controls, in the layout given or the one JSON Forms makes from the schema. */
const controls = () =>
  controlsIn(
    props.uischema ?? Generate.uiSchema(props.schema, undefined, undefined, props.schema),
    (element) => isVisible(element, now.value.data, '', ajv, undefined),
  );
/** The first error of each field whose rows the form shows, and the data can't hold them all. */
function rowErrors() {
  if (kept.size === 0) {
    return [];
  }
  return controls().flatMap(({ path, shown }) => {
    const [message] = rowProblems((shown && kept.get(path)) || []).values();
    const instancePath = `/${path.replaceAll('.', '/')}`;
    return message === undefined
      ? []
      : [{ instancePath, keyword: problemKeyword, message, params: {}, schemaPath: '' }];
  });
}
/** Gives the form's errors and its reason: the schema's errors, then those of the rows. */
function report() {
  const { errors: checked } = now.value;
  const found = [checked, rowErrors()].flat().filter((error) => error !== undefined);
  // The models hold a parent's values, which stay as they were until the parent renders again.
  errors.value = found;
  reason.value = sendReason(found);
}
watch(kept, report);
watch(
  () => props.uischema,
  () => {
    const paths = new Set(controls().map(({ path }) => path));
    for (const path of kept.keys()) {
      if (!paths.has(path)) {
        kept.delete(path);
      }
    }
  },
);

function onChange(event: JsonFormsChangeEvent) {
  emit('update:data', event.data);
  now.value = event;
  report();
}
</script>

<template>
  <JsonForms
    :schema="schema"
    :uischema="uischema"
    :data="data"
    :renderers="magiciansRenderers"
    :readonly="disabled"
    :i18n="i18n"
    :ajv="ajv"
    :validation-mode="validationMode ?? 'ValidateAndShow'"
    @change="onChange"
  />
</template>
