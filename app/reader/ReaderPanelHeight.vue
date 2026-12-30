<script setup lang="ts">
/** What fills a panel of the reader (`MagiciansReader`), which says how high it is wherever it shows. */
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue';

const emit = defineEmits<{
  /** How high the content is, in pixels. */
  height: [px: number];
}>();
const box = useTemplateRef<HTMLElement>('box');
let sizes: ResizeObserver | undefined;
/** A folded panel hides its content, which then has no height. */
function measure() {
  const { offsetHeight } = box.value!;
  if (offsetHeight > 0) {
    emit('height', offsetHeight);
  }
}
onMounted(() => {
  sizes = new ResizeObserver(measure);
  sizes.observe(box.value!);
});
onBeforeUnmount(() => sizes!.disconnect());
</script>

<template>
  <div ref="box" class="shrink-0"><slot /></div>
</template>
