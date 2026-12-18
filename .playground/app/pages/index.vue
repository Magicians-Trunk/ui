<script setup lang="ts">
import { UContainer, NuxtLink } from '#components';
import MagiciansPageHeader from '../../../app/shell/MagiciansPageHeader.vue';
import MagiciansStatusBadge from '../../../app/launcher/MagiciansStatusBadge.vue';
</script>

<template>
  <UContainer class="space-y-4 py-8">
    <MagiciansPageHeader title="@magicians/ui" description="Layer playground" />
    <MagiciansStatusBadge state="running" />
    <NuxtLink
      class="text-primary underline"
      to="/windowing"
      title="Opens the windowing, with made-up panels"
      >The windowing, with made-up panels</NuxtLink
    >
  </UContainer>
</template>
