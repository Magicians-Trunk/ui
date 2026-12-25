<script setup lang="ts">
import { useFormField } from '@nuxt/ui/composables';
import { describedBy, useNativeControls } from './native.ts';
import { computed } from 'vue';

/**
 * The inputs of a field that has more than one. The field's label names the group, and its
 * description and error describe it. Each input has a name of its own, so the label leads to none.
 */
const props = defineProps<{ id: string }>();
const native = useNativeControls();
const { labelId, ariaAttrs } = useFormField({}, { bind: false });
const described = computed(() => ({
  ...ariaAttrs.value,
  // A group can't be invalid: its inputs say so.
  'aria-invalid': undefined,
  ...(native.value && { 'aria-describedby': describedBy(props.id) }),
}));
</script>

<template>
  <div role="group" :aria-labelledby="native ? `${id}-label` : labelId" v-bind="described">
    <slot />
  </div>
</template>
