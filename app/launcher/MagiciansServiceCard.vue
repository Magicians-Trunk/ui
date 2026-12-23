<script setup lang="ts">
import { usePresentation } from '../levels/usePresentation.ts';
import { safeLink, UNSAFE_LINK } from './links.ts';
import type { ServiceInfo } from './launcher.ts';
import { uptime } from './uptime.ts';
import ServiceWidget from './ServiceWidget.vue';
import MagiciansAppLinks from './MagiciansAppLinks.vue';
import MagiciansStatusBadge from './MagiciansStatusBadge.vue';
import { UCard, UIcon, UBadge, UButton } from '#components';
import { computed } from 'vue';

/**
 * A SERVICE in a PROJECT, for a person who wants to know if it is on, if it is broken, and if it
 * takes too much of the machine. A SERVICE that provides a widget has it on the card. Only a SERVICE near what it may use says so. The rest say
 * nothing about it. It links to the SERVICE's dashboard, and to each of its other apps in a new
 * tab. A link that `safeLink` refuses stays, disabled, and its tooltip says why. The Professional
 * presentation, which Working mirrors, also shows its image names, ports, containers and uptime.
 * The Learning presentation says it all in words.
 */
const props = defineProps<{ service: ServiceInfo }>();
const presentation = usePresentation();
/** The SERVICE's dashboard, only where a page may follow it. */
const dashboard = computed(() => safeLink(props.service.dashboard));

/** What runs the SERVICE, for the Professional presentation: each fact the SERVICE reports. */
const facts = computed(() => {
  if (presentation.value !== 'professional') {
    return [];
  }
  const { images, ports, containers, runningSince, state } = props.service;
  return [
    { name: 'Images', value: images?.join(', ') },
    { name: 'Ports', value: ports?.join(', ') },
    { name: 'Containers', value: containers?.join(', ') },
    {
      name: 'Uptime',
      value: state === 'running' && runningSince ? uptime(runningSince, Date.now()) : undefined,
    },
  ].filter((fact): fact is { name: string; value: string } => Boolean(fact.value));
});

const busy = computed(() =>
  props.service.state === 'running'
    ? [
        { name: 'Processor', level: props.service.cpu },
        { name: 'Memory', level: props.service.memory },
      ]
        .filter(({ level }) => level === 'high')
        .map(({ name }) => `${name} near its limit`)
    : [],
);
</script>

<template>
  <UCard>
    <div class="flex items-start gap-3">
      <UIcon v-if="service.icon" :name="service.icon" class="size-8 shrink-0" />
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="min-w-0 font-semibold wrap-break-word">{{ service.name }}</h3>
          <MagiciansStatusBadge :state="service.state" />
        </div>
        <p v-if="service.description" class="mt-1 text-muted">{{ service.description }}</p>
        <div v-if="busy.length" class="mt-2 flex flex-wrap gap-1">
          <UBadge v-for="text in busy" :key="text" color="warning" variant="subtle">
            {{ text }}
          </UBadge>
        </div>
        <dl v-if="facts.length" class="mt-2 grid grid-cols-[auto_1fr] gap-x-3 text-sm">
          <template v-for="fact in facts" :key="fact.name">
            <dt class="text-muted">{{ fact.name }}</dt>
            <dd class="min-w-0 wrap-break-word font-mono">{{ fact.value }}</dd>
          </template>
        </dl>
      </div>
    </div>
    <ServiceWidget v-if="service.widget" :widget="service.widget" :dashboard="service.dashboard" />
    <template v-if="service.dashboard || service.links?.length" #footer>
      <div class="flex flex-wrap gap-x-2">
        <UButton
          v-if="service.dashboard"
          :to="dashboard"
          :aria-disabled="dashboard ? undefined : 'true'"
          external
          :title="dashboard ? `Opens ${service.name}'s dashboard, where it is run` : UNSAFE_LINK"
          variant="link"
          trailing-icon="i-lucide-arrow-right"
        >
          Open dashboard
        </UButton>
        <MagiciansAppLinks :links="service.links ?? []" />
      </div>
    </template>
  </UCard>
</template>
