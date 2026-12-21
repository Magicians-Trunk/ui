<script setup lang="ts">
/** The settings of an editor, beside a page that shows each change. */
import { reactive } from 'vue';
import { UFormField } from '#components';
import MagiciansNativeCheckbox from './MagiciansNativeCheckbox.vue';
import MagiciansNativeNumber from './MagiciansNativeNumber.vue';
import MagiciansNativeRadios from './MagiciansNativeRadios.vue';
import MagiciansNativeSelect from './MagiciansNativeSelect.vue';

const FONTS = [
  { label: 'Sans serif', value: 'font-sans' },
  { label: 'Serif', value: 'font-serif' },
  { label: 'Fixed width', value: 'font-mono' },
];
const MODES = [
  { label: 'As it looks', value: 'look', says: 'Shows the page as it looks' },
  { label: 'Markdown', value: 'markdown', says: 'Shows the page as Markdown' },
];

interface Settings {
  wrap: boolean;
  autosave: boolean;
  minutes?: number;
  mode: string;
  font: string;
  size?: number;
}
const settings = reactive<Settings>({
  wrap: true,
  autosave: false,
  minutes: 5,
  mode: 'look',
  font: 'font-sans',
  size: 16,
});
</script>

<template>
  <div class="grid gap-8 p-6 md:grid-cols-2">
    <form class="flex flex-col gap-5" aria-label="Editor settings" @submit.prevent>
      <MagiciansNativeRadios v-model="settings.mode" legend="Shows the page" :items="MODES" />
      <UFormField label="Font">
        <MagiciansNativeSelect
          v-model="settings.font"
          :items="FONTS"
          title="Sets the font of the page"
        />
      </UFormField>
      <MagiciansNativeNumber
        v-model="settings.size"
        label="Text size"
        :min="10"
        :max="32"
        title="Sets the size of the page's text"
      />
      <MagiciansNativeCheckbox
        v-model="settings.wrap"
        label="Wrap long lines"
        title="Wraps each line that is too long for the page"
      />
      <MagiciansNativeCheckbox
        v-model="settings.autosave"
        label="Save by itself"
        switch
        title="Saves the page every few minutes"
      />
      <MagiciansNativeNumber
        v-model="settings.minutes"
        label="Minutes between saves"
        :min="1"
        :max="60"
        title="Sets how often the page saves by itself"
        :reason="settings.autosave ? undefined : 'Turn on Save by itself first'"
      />
    </form>
    <section
      class="min-w-0 overflow-x-auto rounded border border-default p-4"
      :class="[settings.font, settings.wrap ? '' : 'whitespace-nowrap']"
      :style="{ fontSize: `${(settings.size ?? 16) / 16}rem` }"
      aria-label="Page"
    >
      <h2 class="font-semibold">
        {{ settings.mode === 'look' ? 'The plum tree' : '# The plum tree' }}
      </h2>
      <p>
        The plum tree at the end of the garden flowers in March, long before the apple trees do.
      </p>
      <p class="mt-4 text-muted">
        {{
          settings.autosave
            ? `Saves every ${settings.minutes} minutes.`
            : 'Saves only when you save it.'
        }}
      </p>
    </section>
  </div>
</template>
