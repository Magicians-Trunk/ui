<script setup lang="ts">
/** A Launcher's home page. An install from the catalog adds its SERVICE to the list above it. */
import { shallowRef } from 'vue';
import { UButton } from '#components';
import MagiciansPageHeader from '../shell/MagiciansPageHeader.vue';
import type { ServiceInfo, StatusData, Todo, Widget } from './launcher.ts';
import MagiciansAppCard from './MagiciansAppCard.vue';
import MagiciansCatalogCard from './MagiciansCatalogCard.vue';
import MagiciansPackageCard from './MagiciansPackageCard.vue';
import MagiciansServiceList from './MagiciansServiceList.vue';
import MagiciansTodoPanel from './MagiciansTodoPanel.vue';
import MagiciansWidgetCard from './MagiciansWidgetCard.vue';

const services = shallowRef<ServiceInfo[]>([
  {
    name: 'Jellyfin',
    project: 'home',
    state: 'running',
    cpu: 'high',
    description: 'Media server',
    icon: 'i-lucide-film',
    dashboard: 'https://jellyfin.example.test/',
    widget: {
      id: 'watched',
      title: 'Watched today',
      kind: 'stat',
      data: { value: 3, unit: 'films' },
    },
  },
  { name: 'Backups', project: 'work', state: 'stopped', description: 'Nightly copies' },
]);
const PROJECTS = [
  { name: 'home', title: 'Home' },
  { name: 'work', title: 'Work' },
];

const CATALOG = [
  {
    card: MagiciansAppCard,
    name: 'Wiki',
    description: 'Pages that a team writes together',
    icon: 'i-lucide-book-open',
    source: 'open-source',
    ai: true,
  },
  {
    card: MagiciansPackageCard,
    name: 'Notes',
    description: 'Short notes, on every device',
    icon: 'i-lucide-notebook-pen',
    source: 'ours',
    ai: false,
  },
] as const;
/** The versions of the last card in the catalog, each with a button in its `actions` slot. */
const PHOTO_VERSIONS = ['2.0', '1.9'];

const installed = (name: string) => services.value.some((service) => service.name === name);
const install = (name: string, description: string, icon: string) =>
  (services.value = [
    ...services.value,
    { name, project: 'home', state: 'running', description, icon },
  ]);

const TODOS: Todo[] = [
  {
    id: 'approve',
    title: 'Approve the Jellyfin update',
    for: { group: 'admins' },
    project: 'Home',
    link: 'https://launcher.example.test/changes/1',
  },
  {
    id: 'tour',
    title: 'Take the tour',
    for: { person: 'ann' },
    project: 'Work',
    link: 'https://launcher.example.test/tour',
  },
];

const link = 'https://launcher.example.test/';
const status = (id: string, title: string, data: StatusData): Widget => ({
  id,
  title,
  link,
  kind: 'status',
  data,
});
const WIDGETS: Widget[] = [
  {
    id: 'disk',
    title: 'Disk used',
    link,
    kind: 'stat',
    data: { value: 42, unit: 'GB', label: 'of 500 GB' },
  },
  {
    id: 'added',
    title: 'Recently added',
    link,
    kind: 'list',
    data: {
      items: [
        { label: 'The Orchard', value: 'today', href: 'https://jellyfin.example.test/1' },
        { label: 'Winter Soil', value: 'yesterday' },
      ],
    },
  },
  {
    id: 'guide',
    title: 'Guide',
    link,
    kind: 'link',
    data: { href: 'https://docs.example.test/', label: 'Read the guide' },
  },
  {
    id: 'plays',
    title: 'Plays each day',
    link,
    kind: 'chart',
    data: {
      type: 'bar',
      series: [
        {
          name: 'Plays',
          points: [
            { x: 'Mon', y: 3 },
            { x: 'Tue', y: 7 },
            { x: 'Wed', y: 5 },
          ],
        },
      ],
    },
  },
  status('backup', 'Backup', { state: 'ok', message: 'Ran 2 hours ago' }),
  status('certificate', 'Certificate', { state: 'warning', message: 'Ends in 6 days' }),
  status('mail', 'Mail', { state: 'error', message: 'The mail server refused the password' }),
  status('camera', 'Camera', { state: 'unknown', message: 'Sent nothing today' }),
];
</script>

<template>
  <div class="grid gap-8 p-6 xl:grid-cols-[2fr_1fr]">
    <div class="flex min-w-0 flex-col gap-8">
      <MagiciansServiceList :services="services" :projects="PROJECTS" />
      <section class="flex flex-col gap-4" aria-label="Catalog">
        <MagiciansPageHeader title="Catalog" description="More SERVICEs that you can install" />
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <component
            :is="card"
            v-for="{ card, name, description, icon, source, ai } in CATALOG"
            :key="name"
            :source="source"
            :ai="ai"
            :name="name"
            :description="description"
            :icon="icon"
            :status="installed(name) ? 'installed' : 'available'"
            @install="install(name, description, icon)"
          />
          <MagiciansCatalogCard
            name="Photos"
            description="Albums from every phone"
            icon="i-lucide-image"
            :status="installed('Photos') ? 'installed' : 'available'"
          >
            <template v-if="!installed('Photos')" #actions>
              <div class="flex flex-wrap gap-2">
                <UButton
                  v-for="version in PHOTO_VERSIONS"
                  :key="version"
                  :label="`Install ${version}`"
                  :title="`Sets up version ${version} of Photos on this install`"
                  :variant="version === PHOTO_VERSIONS[0] ? 'solid' : 'outline'"
                  @click="install('Photos', `Version ${version}`, 'i-lucide-image')"
                />
              </div>
            </template>
          </MagiciansCatalogCard>
        </div>
      </section>
    </div>
    <div class="flex min-w-0 flex-col gap-4">
      <MagiciansTodoPanel :todos="TODOS" />
      <MagiciansWidgetCard v-for="widget in WIDGETS" :key="widget.id" :widget="widget" />
    </div>
  </div>
</template>
