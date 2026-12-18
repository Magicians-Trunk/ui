<script setup lang="ts">
import { safeLink, UNSAFE_LINK } from './links.ts';
import { serviceTab } from './service-tab.ts';
import { UButton } from '#components';
import { computed } from 'vue';

/**
 * The other apps a SERVICE routes besides its dashboard (authentik's admin, OpenBao's UI), as "Open
 * <app>" links that open in that app's own named tab: in The Trunk's app, a panel. Every place
 * that links to a SERVICE's apps uses this one component: the dashboard frame's footer and the
 * Launcher's SERVICE cards. A link that `safeLink` refuses stays, disabled, and its tooltip says
 * why.
 */
const props = defineProps<{ links: { title: string; url: string }[] }>();

/** Each app's link, with its URL only where a page may follow it. */
const apps = computed(() => props.links.map((link) => ({ ...link, href: safeLink(link.url) })));
</script>

<template>
  <ul v-if="links.length" class="flex flex-wrap gap-x-2" aria-label="Apps">
    <li v-for="link in apps" :key="link.url">
      <UButton
        :to="link.href"
        :aria-disabled="link.href ? undefined : 'true'"
        :target="link.href && serviceTab(link.href)"
        :title="link.href ? `Opens ${link.href}` : UNSAFE_LINK"
        no-rel
        variant="link"
        color="neutral"
        class="px-0"
        trailing-icon="i-lucide-external-link"
      >
        Open {{ link.title }}
      </UButton>
    </li>
  </ul>
</template>
