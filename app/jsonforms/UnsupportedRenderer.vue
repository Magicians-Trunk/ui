<script setup lang="ts">
import { rendererProps } from '@jsonforms/vue';
import { UAlert } from '#components';
import { computed, inject } from 'vue';
import { rowKey } from './row.ts';
import RowLine from './RowLine.vue';

/**
 * Shown for anything the renderers below do not cover, such as arrays and nested objects. In a form
 * drawn as rows, it is a row: a read-only one shows its value, and any other says that the person
 * can't change it there.
 */
const props = defineProps(rendererProps());
const name = computed(() => {
  const { uischema } = props;
  if ('label' in uischema && typeof uischema.label === 'string') {
    return uischema.label;
  }
  return 'scope' in uischema ? String(uischema.scope).split('/').at(-1) : uischema.type;
});
/** The row, where the form around it draws rows. */
const row = inject(rowKey, undefined);
</script>

<template>
  <RowLine v-if="row" :row="row" :label="row.label">
    <span class="min-w-0 break-words" :title="row.says">{{
      row.fact ?? "Can't be changed here"
    }}</span>
  </RowLine>
  <UAlert
    v-else
    color="warning"
    variant="subtle"
    icon="i-lucide-triangle-alert"
    :title="`This field can't be filled in here: ${name}`"
    description="This SERVICE's wizard needs a field that The Trunk can't show."
  />
</template>
