<script setup lang="ts">
import type { Layout, UISchemaElement } from '@jsonforms/core';
import { DispatchRenderer, rendererProps, useJsonFormsLayout } from '@jsonforms/vue';
import { computed } from 'vue';

/** VerticalLayout, HorizontalLayout, Group and a Categorization's Category. */
const props = defineProps(rendererProps<Layout>());
const { layout } = useJsonFormsLayout(props);
const isGroup = computed(() => layout.value.uischema.type === 'Group');
/**
 * The field of a control, which is part of its key. Two steps can have a control at the same place,
 * and each control keeps to its own field.
 */
const scopeOf = (element: UISchemaElement): unknown => Reflect.get(element, 'scope');
</script>

<template>
  <fieldset
    v-if="layout.visible"
    :class="[
      'flex gap-4',
      layout.direction === 'row' ? 'flex-row flex-wrap' : 'flex-col',
      isGroup && 'rounded-md border border-default p-4',
    ]"
  >
    <legend v-if="isGroup && layout.label" class="px-1 text-sm font-medium">
      {{ layout.label }}
    </legend>
    <DispatchRenderer
      v-for="(element, index) in layout.uischema.elements"
      :key="`${layout.path}-${index}-${scopeOf(element)}`"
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
