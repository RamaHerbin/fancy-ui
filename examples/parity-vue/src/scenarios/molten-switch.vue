<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/molten-switch/BasicUsage.svelte.
import { ref } from "vue";
import { MoltenSwitch } from "fancy-ui-vue";

const checked = ref(false);
</script>

<template>
	<div class="flex w-full items-center justify-center p-16">
		<MoltenSwitch v-model:checked="checked" label="Notifications" />
	</div>
</template>
