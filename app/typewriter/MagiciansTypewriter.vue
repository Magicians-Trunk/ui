<script setup lang="ts">
/**
 * Text that types itself out, a character every `speed` milliseconds, as onboarding's screens do.
 * `instant` (a page's "Show it all" button) shows the rest at once, and so does a person who asks
 * for less motion. The text not yet typed keeps its place, so nothing below it moves.
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = withDefaults(defineProps<{ text: string; speed?: number; instant?: boolean }>(), {
  speed: 18,
});
const emit = defineEmits<{ done: [] }>();

const typed = ref(0);
let timer: ReturnType<typeof setInterval> | undefined;

function finish() {
  clearInterval(timer);
  timer = undefined;
  typed.value = props.text.length;
  emit('done');
}

watch(
  () => props.instant,
  (instant) => {
    if (instant && timer) {
      finish();
    }
  },
);

onMounted(() => {
  if (props.instant || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    finish();
    return;
  }
  timer = setInterval(() => {
    typed.value += 1;
    if (typed.value >= props.text.length) {
      finish();
    }
  }, props.speed);
});
onBeforeUnmount(() => clearInterval(timer));
</script>

<template>
  <p :aria-label="text">
    <span aria-hidden="true">{{ text.slice(0, typed) }}</span>
    <span aria-hidden="true" class="invisible">{{ text.slice(typed) }}</span>
  </p>
</template>
