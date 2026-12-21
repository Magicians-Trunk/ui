<script setup lang="ts">
/**
 * One wire over stages. A wire inside a stage always draws. A wire from one stage to another draws
 * only while it is on the lit path, with what it says.
 */
import { BezierEdge } from '@vue-flow/core';
import type { EdgeProps } from '@vue-flow/core';
import { computed, inject } from 'vue';
import { editorContextKey } from './editor-context.ts';
import type { DrawnWire } from './stage-layout.ts';

const props = defineProps<{ wire: EdgeProps<DrawnWire> }>();
const editor = inject(editorContextKey)!;
const on = computed(() => editor.litWire(props.wire.id));
</script>

<template>
  <g v-if="on || !props.wire.data.crosses" data-wire :data-on="on || undefined">
    <BezierEdge v-bind="props.wire" />
  </g>
</template>
