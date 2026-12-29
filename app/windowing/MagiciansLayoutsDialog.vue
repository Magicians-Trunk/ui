<script setup lang="ts">
/**
 * Window > Layouts: the app's built-in layouts, Default first, then the layouts saved. Restore
 * puts each back, and Delete takes a saved one away. A name field saves the window's layout
 * (`windowing/saved-layouts.ts`). The person can't delete a built-in layout or save under its
 * name, as it is never among those saved, and its Delete button's tooltip says why. A save under a
 * name already saved replaces that layout, and the button says so. Restore closes the dialog, so
 * the panels show. The app keeps the layouts, and does what the person asks.
 */
import { builtInNamed, layoutName, layoutNamed } from './saved-layouts.ts';
import type { SavedLayout } from './saved-layouts.ts';
import { UModal, UButton, UFormField, UInput } from '#components';
import { computed, ref, watch } from 'vue';

const props = defineProps<{
  /** The app's built-in layouts, Default first, which nobody can delete or save over. */
  builtIn: readonly string[];
  /** The layouts saved, apart from the built-in ones. */
  saved: readonly SavedLayout[];
  /** The app whose built-in layouts they are, as "GrimSpec". */
  app: string;
  /** A line under the dialog's title, where the app has one. */
  description?: string;
  /** What a built-in layout is for, by its name, which its Restore's tooltip says. */
  says?: Readonly<Record<string, string>>;
  /** Whether the app saves a layout now. */
  saving?: boolean;
}>();
const emit = defineEmits<{
  save: [name: string];
  restore: [name: string];
  delete: [name: string];
}>();
/** Whether the dialog shows. */
const open = defineModel<boolean>('open', { required: true });

const name = ref('');
watch(open, () => (name.value = ''));

const names = computed(() => [...props.builtIn, ...props.saved.map((each) => each.name)]);
const replacing = computed(() => layoutNamed(props.saved, name.value) !== undefined);
/** Whether a layout in the list is built in. */
const isBuiltIn = (each: string) => props.builtIn.includes(each);
/** Why a built-in layout's Delete does nothing, which its tooltip says. */
const kept = (each: string) => `${each} comes with ${props.app}, so you can't delete it.`;
/** What Restore does with a layout, and what a built-in one is for. */
const restores = (each: string) =>
  [`Lays the panels out as ${each} has them`, props.says?.[each]].filter(Boolean).join('. ');
/** Why the person can't save under the name they typed, if they can't. */
const unsaved = computed(() => {
  if (props.saving) {
    return 'The app saves a layout now.';
  }
  if (layoutName(name.value).key === '') {
    return 'Type a name for the layout first.';
  }
  const builtIn = builtInNamed(props.builtIn, name.value);
  if (builtIn) {
    return `${builtIn} comes with ${props.app}. Choose another name.`;
  }
  return undefined;
});

function save() {
  if (unsaved.value !== undefined) {
    return;
  }
  emit('save', name.value);
  name.value = '';
}

function remove(chosen: string) {
  if (!isBuiltIn(chosen)) {
    emit('delete', chosen);
  }
}

function restore(chosen: string) {
  emit('restore', chosen);
  open.value = false;
}
</script>

<template>
  <UModal v-model:open="open" title="Layouts" :description="description">
    <template #close="{ ui }">
      <UButton
        aria-label="Close"
        :class="ui.close()"
        color="neutral"
        icon="i-lucide-x"
        title="Closes Layouts"
        variant="ghost"
      />
    </template>
    <template #body>
      <div class="flex flex-col gap-4">
        <ul aria-label="Layouts" class="flex flex-col gap-1" data-testid="layouts">
          <li
            v-for="each in names"
            :key="each"
            class="flex items-center gap-2"
            data-testid="layout"
          >
            <span class="min-w-0 flex-1 truncate text-sm">{{ each }}</span>
            <UButton
              :aria-label="`Restore ${each}`"
              color="neutral"
              data-testid="layout-restore"
              label="Restore"
              size="xs"
              :title="restores(each)"
              variant="outline"
              @click="restore(each)"
            />
            <UButton
              :aria-disabled="isBuiltIn(each)"
              :aria-label="`Delete ${each}`"
              color="neutral"
              data-testid="layout-delete"
              label="Delete"
              size="xs"
              :title="isBuiltIn(each) ? kept(each) : `Deletes the ${each} layout`"
              variant="ghost"
              data-lasting
              @click="remove(each)"
            />
          </li>
        </ul>
        <form class="flex items-end gap-2" @submit.prevent="save">
          <UFormField class="min-w-0 flex-1" label="Save this layout as">
            <UInput
              v-model="name"
              class="w-full"
              data-testid="layout-name"
              title="The name to save this window's layout under"
            />
          </UFormField>
          <UButton
            :aria-disabled="unsaved !== undefined"
            data-testid="layout-save"
            :label="saving ? 'Saving...' : replacing ? 'Replace' : 'Save'"
            :loading="saving"
            :title="
              unsaved ??
              (replacing
                ? `Saves this window's layout in place of ${name.trim()}`
                : `Saves this window's layout as ${name.trim()}`)
            "
            type="submit"
          />
        </form>
      </div>
    </template>
  </UModal>
</template>
