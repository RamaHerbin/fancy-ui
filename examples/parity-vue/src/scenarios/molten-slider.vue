<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/molten-slider/BasicUsage.svelte.
import { ref } from "vue";
import { MoltenSlider } from "fancy-ui-vue";

const value = ref(40);
</script>

<template>
	<div class="flex w-full flex-col items-center justify-center gap-3 p-16">
		<MoltenSlider v-model:value="value" aria-label="Volume" class="w-full max-w-sm" />
		<p class="text-muted-foreground text-xs">Volume: {{ value }}</p>
	</div>
</template>
