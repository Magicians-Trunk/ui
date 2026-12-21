<script lang="ts">
/** How long the made-up server takes to answer. */
export const ANSWER_MS = 400;
</script>

<script setup lang="ts">
/**
 * A wizard that restores a SERVICE from a backup folder. It lists the folders and answers the
 * queries from made-up data, where an app asks its server.
 */
import type { JsonSchema, UISchemaElement } from '@jsonforms/core';
import { computed, ref, shallowRef } from 'vue';
import type { FolderListing } from '../folder-picker/folders.ts';
import MagicError from '../shell/MagicError.vue';
import type { MagicErrorBody } from '../shell/MagicError.vue';
import MagiciansPageHeader from '../shell/MagiciansPageHeader.vue';
import MagiciansReasonButton from '../tooltip/MagiciansReasonButton.vue';
import MagiciansJsonForms from './MagiciansJsonForms.vue';

const schema: JsonSchema = {
  type: 'object',
  properties: {
    folder: { type: 'string', description: 'Holds the backup' },
    passphrase: { type: 'string' },
    service: { type: 'string', description: 'Comes back as the backup has it' },
  },
};
const uischema: UISchemaElement & { elements: unknown[] } = {
  type: 'Categorization',
  elements: [
    {
      type: 'Category',
      label: 'Backup',
      elements: [
        {
          type: 'Control',
          scope: '#/properties/folder',
          label: 'Folder',
          options: { format: 'folder', browse: 'folders.list', pick: 'any' },
        },
        {
          type: 'Control',
          scope: '#/properties/passphrase',
          label: 'Passphrase',
          options: {
            format: 'password',
            askWhen: {
              query: 'backup.lock',
              from: ['folder'],
              checking: 'Checking whether this backup needs a passphrase',
            },
          },
        },
      ],
    },
    {
      type: 'Category',
      label: 'SERVICE',
      elements: [
        {
          type: 'Control',
          scope: '#/properties/service',
          label: 'SERVICE',
          options: {
            choicesFrom: {
              query: 'backup.services',
              from: ['folder'],
              value: 'name',
              label: 'title',
            },
          },
        },
        {
          type: 'Label',
          text: 'Backup taken',
          options: {
            factFrom: {
              query: 'backup.taken',
              from: ['folder', 'service'],
              fact: 'day',
              checking: 'Reading when the backup was taken',
            },
          },
        },
      ],
    },
  ],
};

const ROOT = '/Users/ann';
const LOCKED = `${ROOT}/garden-backup`;
/** The passphrase that opens the locked backup. */
const PASSPHRASE = 'plum';
const SERVICES = [
  { name: 'notes', title: 'Notes', day: 'November 3' },
  { name: 'wiki', title: 'Wiki', day: 'October 28' },
];

/** An answer after a moment, as a server gives it. */
const answer = <T>(value: T) =>
  new Promise<T>((resolve) => {
    setTimeout(resolve, ANSWER_MS, value);
  });

const listFolders = (_query: string, path = ROOT): Promise<FolderListing> =>
  answer({
    root: ROOT,
    path,
    ...(path !== ROOT && { parent: ROOT }),
    folders: (path === ROOT ? ['garden-backup', 'home-backup'] : []).map((name) => ({
      name,
      path: `${ROOT}/${name}`,
      project: false,
      empty: false,
    })),
  });

const locked = shallowRef(false);
function askQuery(query: string, input: Record<string, unknown>): Promise<unknown> {
  if (query === 'backup.lock') {
    locked.value = input.folder === LOCKED;
    return answer(
      locked.value
        ? { needed: true, reason: `This backup is locked. Its passphrase is ${PASSPHRASE}.` }
        : { needed: false },
    );
  }
  return answer(
    query === 'backup.services' ? SERVICES : SERVICES.find(({ name }) => name === input.service),
  );
}

const data = shallowRef<unknown>({});
/** What the form holds, by field. */
const given = computed((): Record<string, unknown> => ({ ...Object(data.value) }));
const checking = ref<string>();
const sending = shallowRef(false);
const made = shallowRef<string>();
const failure = shallowRef<MagicErrorBody>();

/** Why the wizard can't send the form now, which its button's tooltip says. */
const waits = computed(() => {
  if (checking.value) {
    return checking.value;
  }
  if (!given.value.folder) {
    return 'Choose the folder of the backup first';
  }
  if (locked.value && !given.value.passphrase) {
    return 'Type the passphrase of the backup first';
  }
  return given.value.service ? undefined : 'Choose a SERVICE to restore first';
});

async function restore() {
  made.value = undefined;
  failure.value = undefined;
  sending.value = true;
  const { folder, passphrase, service } = given.value;
  const opens = await answer(!locked.value || passphrase === PASSPHRASE);
  sending.value = false;
  if (opens) {
    made.value = `Restored ${SERVICES.find(({ name }) => name === service)!.title} from ${String(folder)}.`;
  } else {
    failure.value = {
      code: 'WRONG_PASSPHRASE',
      status: 403,
      message: 'This passphrase does not open the backup.',
    };
  }
}
</script>

<template>
  <div class="mx-auto flex max-w-2xl flex-col gap-6 p-6">
    <MagiciansPageHeader
      title="Restore a SERVICE"
      description="Puts a SERVICE back from a backup folder"
    />
    <MagiciansJsonForms
      v-model:checking="checking"
      :schema="schema"
      :uischema="uischema"
      :data="data"
      :browse-folders="listFolders"
      :ask-query="askQuery"
      :disabled="sending"
      @update:data="data = $event"
    />
    <MagiciansReasonButton
      class="self-start"
      :label="sending ? 'Restoring...' : 'Restore the SERVICE'"
      says="Restores the SERVICE that you chose"
      :reason="waits"
      :loading="sending"
      @click="restore"
    />
    <p v-if="made" role="status">{{ made }}</p>
    <MagicError v-if="failure" :error="failure" />
  </div>
</template>
