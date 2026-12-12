<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/smoked-date-reel/BasicUsage.svelte (a fixed date keeps the capture deterministic).
import { ref } from "vue";
import { SmokedDateReel } from "fancy-ui-vue";

const value = ref<Date | string | null>("2026-12-24");
</script>

<template>
	<div class="flex w-full flex-col items-center justify-center gap-4 p-10">
		<SmokedDateReel v-model:value="value" aria-label="Delivery date" />
		<p class="text-muted-foreground text-xs" aria-live="polite">
			{{ value instanceof Date ? value.toDateString() : value }}
		</p>
	</div>
</template>
