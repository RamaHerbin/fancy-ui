<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/smoked-switch/BasicUsage.svelte (no page backdrop, so the capture is deterministic).
import { ref } from "vue";
import { SmokedSwitch } from "fancy-ui-vue";

const checked = ref(true);
</script>

<template>
	<div class="flex w-full items-center justify-center p-10">
		<SmokedSwitch v-model:checked="checked">Night mode</SmokedSwitch>
	</div>
</template>
