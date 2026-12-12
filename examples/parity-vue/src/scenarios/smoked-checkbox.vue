<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/smoked-checkbox/BasicUsage.svelte (no page backdrop, so the capture is deterministic).
import { ref } from "vue";
import { SmokedCheckbox } from "fancy-ui-vue";

const checked = ref(true);
</script>

<template>
	<div class="flex w-full items-center justify-center p-10">
		<SmokedCheckbox v-model:checked="checked">Remember this device</SmokedCheckbox>
	</div>
</template>
