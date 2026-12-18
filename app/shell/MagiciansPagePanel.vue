<script setup lang="ts">
/** A dashboard page: its title in the navbar, with room on the right for the page's buttons. */
import { UDashboardPanel, UDashboardNavbar } from '#components';

defineProps<{ id: string; title: string }>();
</script>

<template>
  <UDashboardPanel :id="id">
    <template #header>
      <UDashboardNavbar :title="title">
        <template #right>
          <slot name="right" />
        </template>
      </UDashboardNavbar>
    </template>
    <template #body>
      <slot />
    </template>
  </UDashboardPanel>
</template>
