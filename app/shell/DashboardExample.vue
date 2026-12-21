<script lang="ts">
/** How long the made-up server takes to answer. */
export const ANSWER_MS = 1000;
</script>

<script setup lang="ts">
/**
 * A SERVICE's dashboard, with a page of secrets. The list loads from made-up data, where an app
 * asks its server. A SERVICE still uses the first secret, so its delete fails.
 */
import { useToast } from '@nuxt/ui/composables';
import { computed, onMounted, shallowRef } from 'vue';
import { USkeleton } from '#components';
import MagiciansConfirm from '../confirm/MagiciansConfirm.vue';
import MagiciansReasonButton from '../tooltip/MagiciansReasonButton.vue';
import MagicError from './MagicError.vue';
import type { MagicErrorBody } from './MagicError.vue';
import MagiciansDashboardShell from './MagiciansDashboardShell.vue';
import MagiciansPageHeader from './MagiciansPageHeader.vue';
import MagiciansPagePanel from './MagiciansPagePanel.vue';

interface Secret {
  name: string;
  usedBy?: string;
}
const ITEMS = [[{ label: 'Secrets', icon: 'i-lucide-key-round', to: '/' }]];

/** An answer after a moment, as a server gives it. */
const answer = <T>(value: T) =>
  new Promise<T>((resolve) => {
    setTimeout(resolve, ANSWER_MS, value);
  });

const stored = shallowRef<Secret[]>([
  { name: 'database-password', usedBy: 'Wiki' },
  { name: 'mail-token' },
  { name: 'old-api-key' },
]);
/** The secrets that the page shows, or nothing while they load. */
const secrets = shallowRef<Secret[]>();
const removing = shallowRef<string>();
const failure = shallowRef<MagicErrorBody>();
const toast = useToast();
/** Why the page can't read the list again now, which the button's tooltip says. */
const waits = computed(() => {
  if (removing.value) {
    return `${removing.value} is running`;
  }
  return secrets.value ? undefined : 'The list loads now';
});

async function load() {
  secrets.value = undefined;
  secrets.value = await answer(stored.value);
}
onMounted(load);

const commandOf = ({ name }: Secret) => `The delete of ${name}`;
async function remove(secret: Secret) {
  failure.value = undefined;
  removing.value = commandOf(secret);
  await answer(undefined);
  removing.value = undefined;
  if (secret.usedBy) {
    failure.value = {
      code: 'IN_USE',
      status: 409,
      message: `${secret.usedBy} uses ${secret.name}, so it stays.`,
      data: { service: secret.usedBy },
    };
    return;
  }
  stored.value = stored.value.filter(({ name }) => name !== secret.name);
  secrets.value = stored.value;
  toast.add({ title: `Deleted ${secret.name}.`, color: 'success' });
}
</script>

<template>
  <MagiciansDashboardShell
    title="Secrets Service"
    :items="ITEMS"
    launcher="https://launcher.example.test/"
  >
    <MagiciansPagePanel id="secrets" title="Secrets">
      <template #right>
        <MagiciansReasonButton
          color="neutral"
          icon="i-lucide-refresh-cw"
          :label="secrets ? 'Refresh' : 'Reading the secrets...'"
          :loading="!secrets"
          says="Reads the list again"
          :reason="waits"
          variant="outline"
          @click="load"
        />
      </template>
      <MagiciansPageHeader
        title="Work"
        description="The secrets that the SERVICEs of this PROJECT read"
      />
      <MagicError v-if="failure" :error="failure" />
      <div
        v-if="!secrets"
        class="flex flex-col gap-2"
        role="status"
        aria-label="Reading the secrets"
      >
        <USkeleton v-for="row in 3" :key="row" class="h-12" />
      </div>
      <ul v-else class="divide-y divide-default" aria-label="Secrets">
        <li
          v-for="secret in secrets"
          :key="secret.name"
          class="flex items-center justify-between gap-4 py-2"
        >
          <span class="min-w-0 truncate" :title="secret.name">{{ secret.name }}</span>
          <MagiciansConfirm
            label="Delete"
            icon="i-lucide-trash-2"
            color="error"
            :title="`Delete ${secret.name}?`"
            :confirm="`Delete ${secret.name}`"
            :name="commandOf(secret)"
            doing="Deleting..."
            :busy="removing"
            @confirm="remove(secret)"
          >
            <p><strong>Secret:</strong> {{ secret.name }}</p>
            <p><strong>Used by:</strong> {{ secret.usedBy ?? 'no SERVICE' }}</p>
          </MagiciansConfirm>
        </li>
      </ul>
    </MagiciansPagePanel>
  </MagiciansDashboardShell>
</template>
