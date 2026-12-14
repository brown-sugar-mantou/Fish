<script setup lang="ts">
/** A small counter on the corner of a button; shows nothing for 0 / empty. */
defineProps<{ value: number | string | null | undefined }>()
</script>

<template>
  <span v-if="value !== null && value !== undefined && value !== 0 && value !== ''" class="q-badge">{{ value }}</span>
</template>
