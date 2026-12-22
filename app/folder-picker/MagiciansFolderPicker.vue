<script setup lang="ts">
import type {
  BrowseFolders,
  FolderEntry,
  FolderListing,
  FolderPick,
  NativeFolderDialog,
} from './folders.ts';
import { errorMessage } from '../shell/error-message.ts';
import { joinPath, namesBelow, parentOf } from './paths.ts';
import { UButton, UModal, UIcon, UBadge } from '#components';
import { computed, ref, watch } from 'vue';

/**
 * Picks a folder The Trunk can reach, and the person types nothing by hand. In a browser it
 * browses the folders `browse` lists (only those inside the folder The Trunk shares with its
 * cluster). In the desktop app (`native`) it opens the system's folder dialog, then checks the
 * folder with `browse` and says why it refuses one. It validates as the person picks: the value is
 * only ever a folder that the person can use, else nothing.
 *
 * * `pick: 'any'` - any folder.
 * * `pick: 'project'` - a PROJECT folder (one with a TRUNK CONFIG).
 * * `pick: 'new'` - the folder a new one named `newName` goes in. The value is that new folder,
 *   which must not exist yet or must be empty.
 */
const props = withDefaults(
  defineProps<{
    browse: BrowseFolders;
    pick?: FolderPick;
    newName?: string;
    native?: NativeFolderDialog;
    disabled?: boolean;
  }>(),
  { pick: 'any', newName: undefined, native: undefined, disabled: false },
);
const value = defineModel<string>();

/** The folder chosen: the PROJECT folder, any folder, or the one a new folder goes in. */
const chosen = ref<string>();
/** What is in the chosen folder, for `new`: whether the new name is taken. */
const chosenListing = ref<FolderListing>();
const problem = ref<string>();
/** Why the system's folder dialog failed. The folder chosen before stays. */
const dialogError = ref<string>();

const open = ref(false);
const listing = ref<FolderListing>();
const loading = ref(false);
const browseError = ref<string>();

/** The new folder's path, and why the person can't use it, if they can't. */
const target = computed(() => {
  if (chosen.value === undefined) {
    return undefined;
  }
  if (props.pick !== 'new') {
    return { path: chosen.value };
  }
  if (!props.newName) {
    return { path: undefined };
  }
  const path = joinPath(chosen.value, props.newName);
  const taken = chosenListing.value?.folders.find((entry) => entry.name === props.newName);
  return taken && !taken.empty
    ? {
        path,
        problem: `${path} is already there, with things in it. Choose another place or name.`,
      }
    : { path };
});

watch(
  [target, problem],
  () => {
    value.value = problem.value || target.value?.problem ? undefined : target.value?.path;
  },
  { deep: true },
);

async function load(path?: string) {
  loading.value = true;
  browseError.value = undefined;
  try {
    listing.value = await props.browse(path);
  } catch (error) {
    browseError.value = errorMessage(error);
  } finally {
    loading.value = false;
  }
}

/** Takes `path` as the chosen folder. `listed` is what is in it (for a new folder, its place). */
function choose(path: string, listed?: FolderListing) {
  chosen.value = path;
  problem.value = undefined;
  chosenListing.value = listed;
  open.value = false;
}

/** Opens the browser where the last choice was, or at the shared folder. */
async function openBrowser() {
  open.value = true;
  const start = props.pick === 'project' && chosen.value ? parentOf(chosen.value) : chosen.value;
  await load(start);
  if (browseError.value !== undefined && start !== undefined) {
    await load();
  }
}

/** The desktop app's dialog, then the same checks the browser's picker makes. */
async function openNative(native: NativeFolderDialog) {
  dialogError.value = undefined;
  const path = await native.pickFolder().catch((error: unknown) => {
    dialogError.value = errorMessage(error);
    return undefined;
  });
  if (path === undefined) {
    return;
  }
  try {
    if (props.pick === 'project') {
      const around = await props.browse(parentOf(path));
      const entry = around.folders.find((folder) => folder.path === path);
      if (!entry?.project) {
        throw new Error(`${path} is not a PROJECT folder: it has no TRUNK CONFIG FILE`);
      }
      choose(path);
    } else {
      choose(path, await props.browse(path));
    }
  } catch (error) {
    chosen.value = path;
    problem.value = errorMessage(error);
  }
}

const pickFolder = () => (props.native ? openNative(props.native) : openBrowser());

/** The folders from the shared folder down to the one shown, for the breadcrumb. */
const trail = computed(() => {
  const shown = listing.value;
  if (!shown) {
    return [];
  }
  const steps = [{ name: shown.root, path: shown.root }];
  let path = shown.root;
  for (const name of namesBelow(shown.root, shown.path)) {
    path = joinPath(path, name);
    steps.push({ name, path });
  }
  return steps;
});

const titles: Record<FolderPick, string> = {
  any: 'Choose a folder',
  new: 'Choose where the new folder goes',
  project: 'Choose a PROJECT folder',
};
const icon = (entry: FolderEntry) => (entry.project ? 'i-lucide-folder-git-2' : 'i-lucide-folder');
</script>

<template>
  <div class="flex w-full flex-col gap-2">
    <div class="flex flex-wrap items-center gap-2">
      <UButton
        :label="chosen ? 'Choose another folder' : titles[pick]"
        icon="i-lucide-folder-open"
        title="Lists the folders The Trunk can reach, to choose from"
        variant="outline"
        :aria-disabled="disabled ? 'true' : undefined"
        @click="disabled || pickFolder()"
      />
      <code v-if="chosen" class="min-w-0 text-sm break-all">{{ chosen }}</code>
      <span v-else class="text-sm text-muted">No folder chosen yet</span>
    </div>
    <p v-if="dialogError" class="text-sm text-error" role="alert">{{ dialogError }}</p>
    <p v-if="problem || target?.problem" class="text-sm text-error" role="alert">
      {{ problem ?? target?.problem }}
    </p>
    <p v-else-if="pick === 'new' && target?.path" class="text-sm text-muted">
      It will make <code class="break-all">{{ target.path }}</code>
    </p>
    <p v-else-if="pick === 'new' && chosen" class="text-sm text-muted">
      Give it a short name above to see the folder it will make.
    </p>

    <UModal v-model:open="open" :title="titles[pick]" :ui="{ content: 'max-w-2xl' }">
      <template #body>
        <p class="mb-3 text-sm text-muted">
          The Trunk shows only the folders inside
          {{ listing?.root ?? 'the folder The Trunk shares' }}: it can't reach any other.
        </p>
        <nav
          v-if="trail.length"
          aria-label="Folder path"
          class="mb-3 flex flex-wrap items-center gap-1"
        >
          <template v-for="(step, index) in trail" :key="step.path">
            <UIcon v-if="index > 0" name="i-lucide-chevron-right" class="text-muted" />
            <UButton
              :label="step.name"
              variant="link"
              color="neutral"
              size="sm"
              class="px-0"
              :aria-disabled="index === trail.length - 1 ? 'true' : undefined"
              :title="
                index === trail.length - 1 ? 'The folder shown now' : `Goes back to ${step.name}`
              "
              @click="index < trail.length - 1 && load(step.path)"
            />
          </template>
        </nav>
        <p v-if="browseError" class="text-sm text-error" role="alert">{{ browseError }}</p>
        <p v-else-if="loading" class="text-sm text-muted">Listing the folders...</p>
        <p v-else-if="listing && listing.folders.length === 0" class="text-sm text-muted">
          No folders in here.
        </p>
        <ul v-else-if="listing" class="flex flex-col gap-1">
          <li v-for="entry in listing.folders" :key="entry.path" class="flex items-center gap-2">
            <UButton
              :label="entry.name"
              :icon="icon(entry)"
              variant="ghost"
              color="neutral"
              class="min-w-0 flex-1 justify-start"
              :title="`Shows the folders inside ${entry.name}`"
              @click="load(entry.path)"
            />
            <UBadge v-if="entry.project" color="primary" variant="subtle">PROJECT</UBadge>
            <UButton
              v-if="pick === 'project' && entry.project"
              label="Choose"
              size="sm"
              :title="`Takes ${entry.name} as the PROJECT folder`"
              @click="choose(entry.path)"
            />
          </li>
        </ul>
      </template>
      <template #footer>
        <div class="flex w-full flex-wrap items-center justify-end gap-2">
          <UButton
            label="Close"
            variant="ghost"
            color="neutral"
            title="Closes the list, and chooses no folder"
            @click="open = false"
          />
          <UButton
            v-if="pick !== 'project' && listing"
            :label="pick === 'new' ? 'Put it in this folder' : 'Use this folder'"
            :title="
              pick === 'new'
                ? 'Makes the new folder inside the folder shown'
                : 'Takes the folder shown'
            "
            @click="choose(listing.path, listing)"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>
