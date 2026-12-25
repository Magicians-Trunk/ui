<script setup lang="ts">
/**
 * A SERVICE the Trunk can install, or something it can set up. `action` names what the button
 * does (Install by default).
 * A panel with buttons of its own, such as an uninstall or a consent page, puts them in the
 * `actions` slot, in place of the Install button and the state badge. What the card is marked with
 * goes in the `marks` slot, under the name and version.
 */
import { UCard, UIcon, UButton, UBadge } from '#components';

withDefaults(
  defineProps<{
    name: string;
    description: string;
    status: 'available' | 'installed';
    icon?: string;
    version?: string;
    action?: string;
  }>(),
  { action: 'Install' },
);
const emit = defineEmits<{ install: [] }>();
</script>

<template>
  <UCard>
    <div class="flex items-start gap-3">
      <UIcon v-if="icon" :name="icon" class="size-8 shrink-0" />
      <div class="min-w-0 flex-1">
        <h3 class="font-semibold wrap-break-word">{{ name }}</h3>
        <p v-if="version" class="text-xs text-muted">{{ version }}</p>
        <slot name="marks" />
        <p class="mt-1 text-sm text-muted">{{ description }}</p>
      </div>
    </div>
    <template #footer>
      <slot name="actions">
        <UButton
          v-if="status === 'available'"
          :title="`Sets up ${name} on this install`"
          @click="emit('install')"
          >{{ action }}</UButton
        >
        <UBadge v-else color="success" variant="subtle">Installed</UBadge>
      </slot>
    </template>
  </UCard>
</template>
