<script setup lang="ts">
import { rendererProps } from '@jsonforms/vue';
import { UAlert } from '#components';
import { computed } from 'vue';

/** Shown for anything the renderers below do not cover, such as arrays and nested objects. */
const props = defineProps(rendererProps());
const name = computed(() => {
  const { uischema } = props;
  if ('label' in uischema && typeof uischema.label === 'string') {
    return uischema.label;
  }
  return 'scope' in uischema ? String(uischema.scope).split('/').at(-1) : uischema.type;
});
</script>

<template>
  <UAlert
    color="warning"
    variant="subtle"
    icon="i-lucide-triangle-alert"
    :title="`This field can't be filled in here: ${name}`"
    description="This SERVICE's wizard needs a field that The Trunk can't show."
  />
</template>
