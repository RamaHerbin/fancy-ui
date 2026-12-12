<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/smoked-slider/BasicUsage.svelte (no page backdrop, so the capture is deterministic).
import { ref } from "vue";
import { SmokedSlider } from "fancy-ui-vue";

const value = ref(40);
</script>

<template>
	<div class="flex w-full items-center justify-center p-10">
		<SmokedSlider v-model:value="value" label="Volume" class="max-w-sm" />
	</div>
</template>
