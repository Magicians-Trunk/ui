<script setup lang="ts">
/**
 * A tip that says what something will do. Its default is "Don't show this tip again". The other
 * choice closes it and shows it again later. It never has OK and Cancel, and nothing else closes
 * it.
 */
import { UModal, UButton } from '#components';

defineProps<{ title: string; description?: string }>();
const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ dismiss: []; remind: [] }>();

function choose(choice: 'dismiss' | 'remind') {
  open.value = false;
  if (choice === 'dismiss') {
    emit('dismiss');
  } else {
    emit('remind');
  }
}
</script>

<template>
  <UModal
    :open="open"
    :title="title"
    :description="description"
    :dismissible="false"
    :close="false"
  >
    <template #body>
      <slot />
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton
          color="neutral"
          title="Closes the tip, which shows again another time"
          variant="ghost"
          @click="choose('remind')"
        >
          Close, and remind me later
        </UButton>
        <UButton autofocus title="Closes the tip for good" @click="choose('dismiss')"
          >Don't show this tip again</UButton
        >
      </div>
    </template>
  </UModal>
</template>
