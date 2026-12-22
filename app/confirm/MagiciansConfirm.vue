<script setup lang="ts">
/**
 * A button that first says what it is about to do, in a dialog, and does it only when the person
 * says so with a button named for the action. A confirm closes the dialog and emits `confirm`: the
 * caller runs it and keeps any failure on its own page. `busy` names what runs on the same thing.
 * While it is this button's `name`, the button says what it does, and while it is anything, the
 * button waits. A button that the person can't press says why in its title. Inside
 * MagiciansDashboardShell the page's guard drops such a press. The early returns cover uses
 * outside it.
 */
import { errorMessage } from '../shell/error-message.ts';
import { UButton, UModal, USkeleton } from '#components';
import { computed, ref } from 'vue';

const props = defineProps<{
  label: string;
  icon?: string;
  /** The dialog's question. */
  title: string;
  /** The dialog's button, named for the action. */
  confirm: string;
  color?: 'primary' | 'error' | 'neutral';
  /** The command this button runs, and what it says while that runs. */
  name?: string;
  doing?: string;
  busy?: string;
  /** Why the button can't act yet. */
  reason?: string;
  /** Reads what the dialog shows, when it opens. If that fails, the dialog says why. */
  prepare?: () => Promise<void>;
  /** Why the person can't confirm the dialog. */
  blocked?: string;
}>();
const emit = defineEmits<{ confirm: [] }>();

const mine = computed(() => props.busy !== undefined && props.busy === props.name);
const waits = computed(() => {
  if (props.reason) {
    return props.reason;
  }
  if (props.busy !== undefined) {
    return mine.value ? props.doing : `${props.busy} is running`;
  }
  return undefined;
});
const open = ref(false);
const preparing = ref(false);
const problem = ref<string>();
const refused = computed(() =>
  preparing.value ? 'Reading what it would do' : (problem.value ?? props.blocked),
);

/** Why a read failed: the SERVICE's own message, the error's, or the thing thrown. */
function failure(error: unknown) {
  const data = typeof error === 'object' && error !== null ? Reflect.get(error, 'data') : undefined;
  const message = typeof data === 'object' && data !== null ? Reflect.get(data, 'message') : data;
  if (typeof message === 'string') {
    return message;
  }
  return errorMessage(error);
}

async function start() {
  if (waits.value) {
    return;
  }
  open.value = true;
  // When the person opens it again while it reads, the dialog shows that read, and no second one
  // starts.
  if (preparing.value) {
    return;
  }
  problem.value = undefined;
  if (!props.prepare) {
    return;
  }
  preparing.value = true;
  await props
    .prepare()
    .catch((error: unknown) => (problem.value = failure(error)))
    .finally(() => (preparing.value = false));
}

function go() {
  if (refused.value) {
    return;
  }
  open.value = false;
  emit('confirm');
}
</script>

<template>
  <UButton
    :label="mine ? doing : label"
    :icon="icon"
    :color="color ?? 'neutral'"
    variant="outline"
    size="sm"
    :loading="mine"
    :aria-disabled="waits ? true : undefined"
    :title="waits ?? title"
    @click="start"
  />
  <UModal v-model:open="open" :title="title">
    <template #body>
      <div v-if="preparing" class="flex flex-col gap-2">
        <USkeleton class="h-4 w-full" />
        <USkeleton class="h-4 w-2/3" />
      </div>
      <p v-else-if="problem" class="text-error" role="alert">{{ problem }}</p>
      <slot v-else />
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton
          label="Not now"
          variant="ghost"
          color="neutral"
          title="Closes this and does nothing"
          @click="open = false"
        />
        <UButton
          :label="confirm"
          :color="color ?? 'primary'"
          :aria-disabled="refused ? true : undefined"
          :title="refused ?? confirm"
          @click="go"
        />
      </div>
    </template>
  </UModal>
</template>
