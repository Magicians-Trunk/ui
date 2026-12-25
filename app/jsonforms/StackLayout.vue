<script setup lang="ts">
import type { Layout, UISchemaElement } from '@jsonforms/core';
import { DispatchRenderer, rendererProps, useJsonFormsLayout } from '@jsonforms/vue';
import { computed } from 'vue';

/**
 * VerticalLayout, HorizontalLayout, Group and a Categorization's Category. A layout of rows, which
 * `rowsOf` makes, sets them close together, in as many columns as it names.
 */
const props = defineProps(rendererProps<Layout>());
const { layout } = useJsonFormsLayout(props);
/** How many columns of rows the layout has, where it is one of rows. */
const rows = computed(() => Number(layout.value.uischema.options?.rows ?? 0));
/** A field's own key, so a layout whose fields change never hands one field's control to another. */
const keyOf = (element: UISchemaElement, index: number) =>
  `${layout.value.path}-${index}-${'scope' in element ? String(element.scope) : ''}`;
const isGroup = computed(() => layout.value.uischema.type === 'Group');
</script>

<template>
  <fieldset
    v-if="layout.visible"
    :class="
      rows > 0
        ? ['grid min-w-0 items-start gap-x-6', { 'grid-cols-2': rows > 1 }]
        : [
            'flex gap-4',
            layout.direction === 'row' ? 'flex-row flex-wrap' : 'flex-col',
            isGroup && 'rounded-md border border-default p-4',
          ]
    "
  >
    <legend v-if="isGroup && layout.label" class="px-1 text-sm font-medium">
      {{ layout.label }}
    </legend>
    <DispatchRenderer
      v-for="(element, index) in layout.uischema.elements"
      :key="keyOf(element, index)"
      :schema="layout.schema"
      :uischema="element"
      :path="layout.path"
      :enabled="layout.enabled"
      :renderers="layout.renderers"
      :cells="layout.cells"
      :class="layout.direction === 'row' && 'min-w-0 flex-1'"
    />
  </fieldset>
</template>
