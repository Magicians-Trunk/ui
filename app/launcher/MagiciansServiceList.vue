<script setup lang="ts">
import type { ServiceInfo } from './launcher.ts';
import MagiciansServiceCard from './MagiciansServiceCard.vue';
import { USkeleton, UButton } from '#components';
import { computed, ref, useId } from 'vue';

/**
 * Every SERVICE, in groups by PROJECT: a plain summary line, filters for all and running, then each
 * PROJECT under its own heading with a card for each of its SERVICEs. `projects` gives the groups
 * and their order, each with its title for people. A PROJECT it lists with no SERVICEs still
 * shows, and says so. A SERVICE whose PROJECT it leaves out gets a group of its own, with the
 * PROJECT's name. The `project` slot puts what a PROJECT's group offers beside its heading.
 * While `loading`, skeletons stand in for the summary and the cards.
 */
const props = defineProps<{
  services: ServiceInfo[];
  projects?: { name: string; title: string }[];
  loading?: boolean;
}>();
defineSlots<{ project?: (scope: { project: string }) => unknown }>();

const onlyRunning = ref(false);
const id = useId();

const shown = computed(() =>
  props.services.filter((service) => !onlyRunning.value || service.state === 'running'),
);
const groups = computed(() => {
  const listed = props.projects ?? [];
  const others = [...new Set(props.services.map((service) => service.project))]
    .filter((name) => !listed.some((project) => project.name === name))
    .map((name) => ({ name, title: name }));
  return [...listed, ...others].map((project) => ({
    ...project,
    installed: props.services.some((service) => service.project === project.name),
    shown: shown.value.filter((service) => service.project === project.name),
  }));
});
const summary = computed(() => {
  const running = shown.value.filter((service) => service.state === 'running').length;
  const broken = shown.value.filter((service) => service.state === 'broken').length;
  const parts = [running === 1 ? '1 SERVICE running' : `${running} SERVICEs running`];
  if (broken) {
    parts.push(`${broken} broken`);
  }
  return parts.join(', ');
});
</script>

<template>
  <section class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <USkeleton v-if="loading" class="h-5 w-48" data-testid="services-loading" />
      <p v-else class="font-medium">{{ summary }}</p>
      <div class="flex items-center gap-2">
        <UButton
          title="Shows every SERVICE, running or not"
          :variant="onlyRunning ? 'ghost' : 'solid'"
          @click="onlyRunning = false"
          >All</UButton
        >
        <UButton
          title="Shows only the SERVICEs that are running"
          :variant="onlyRunning ? 'solid' : 'ghost'"
          @click="onlyRunning = true"
        >
          Running
        </UButton>
      </div>
    </div>
    <div v-if="loading" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <USkeleton v-for="card in 3" :key="card" class="h-28" />
    </div>
    <section
      v-for="(group, at) in loading ? [] : groups"
      :key="group.name"
      class="space-y-3"
      :aria-labelledby="`${id}-${at}`"
      data-testid="project-group"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 :id="`${id}-${at}`" class="text-lg font-semibold">{{ group.title }}</h3>
        <div class="flex flex-wrap items-center gap-2">
          <slot name="project" :project="group.name" />
        </div>
      </div>
      <div v-if="group.shown.length" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <MagiciansServiceCard
          v-for="service in group.shown"
          :key="service.name"
          :service="service"
        />
      </div>
      <p v-else class="text-sm text-muted">
        {{ group.installed ? 'None of its SERVICEs is running.' : 'No SERVICEs installed yet' }}
      </p>
    </section>
    <p v-if="!loading && !groups.length" class="text-sm text-muted">No SERVICEs installed yet</p>
  </section>
</template>
