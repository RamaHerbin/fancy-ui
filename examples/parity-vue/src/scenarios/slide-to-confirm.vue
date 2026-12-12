<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/slide-to-confirm/BasicUsage.svelte (backdrop "none" keeps the capture deterministic).
import { SlideToConfirm } from "fancy-ui-vue";
</script>

<template>
	<div class="flex w-full flex-col items-center justify-center gap-4 p-10">
		<SlideToConfirm
			label="Slide to pay €24"
			armed-label="Press again to pay"
			confirm-label="Paid"
			glow="green"
			backdrop="none"
		/>
	</div>
</template>
