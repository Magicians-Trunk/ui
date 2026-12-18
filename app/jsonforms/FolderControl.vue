<script setup lang="ts">
import ControlField from './ControlField.vue';
import FactLine from './FactLine.vue';
import { useFact } from './read-only.ts';
import MagiciansFolderPicker from '../folder-picker/MagiciansFolderPicker.vue';
import type { ControlElement } from '@jsonforms/core';
import { rendererProps, useJsonFormsControl } from '@jsonforms/vue';
import type { FolderPick } from '../folder-picker/folders.ts';
import {
  folderBrowserKey,
  nativeFolderDialog,
  noFolderBrowser,
  useRootData,
} from './folder-browser.ts';
import { computed, inject } from 'vue';

/**
 * A folder field (`options.format: folder`), which the person picks with MagiciansFolderPicker and
 * never types. `options.browse` names the query that lists folders, and `options.pick` what the
 * person may pick. For a new folder, `options.nameFrom` names the field its name comes from.
 */
const props = defineProps(rendererProps<ControlElement>());
const { control, handleChange } = useJsonFormsControl(props);
const readOnly = useFact(control);
const browser = inject(folderBrowserKey, noFolderBrowser);
const root = useRootData();
const options = computed((): Record<string, unknown> => ({ ...control.value.uischema.options }));
const pick = computed((): FolderPick => {
  const value: unknown = options.value.pick;
  return value === 'new' || value === 'project' ? value : 'any';
});
const newName = computed(() => {
  const value = root.value[String(options.value.nameFrom)];
  return typeof value === 'string' ? value : undefined;
});
const browse = (path?: string) => browser(String(options.value.browse), path);
// None on the server, where there is no desktop app to ask.
const native = nativeFolderDialog();
</script>

<template>
  <FactLine
    v-if="control.visible && readOnly"
    :id="control.id"
    :label="control.label"
    :text="control.data"
    :errors="control.errors"
  />
  <ControlField
    v-else-if="control.visible"
    :id="control.id"
    :label="control.label"
    :description="control.description"
    :required="control.required"
    :errors="control.errors"
  >
    <MagiciansFolderPicker
      :model-value="control.data"
      :browse="browse"
      :pick="pick"
      :new-name="newName"
      :native="native"
      :disabled="!control.enabled"
      @update:model-value="handleChange(control.path, $event)"
    />
  </ControlField>
</template>
