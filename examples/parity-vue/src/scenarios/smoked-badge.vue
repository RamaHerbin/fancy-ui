<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/smoked-badge/BasicUsage.svelte.
import { SmokedBadge } from "fancy-ui-vue";
</script>

<template>
	<div class="flex w-full items-center justify-center gap-4 p-10">
		<SmokedBadge>New</SmokedBadge>
		<SmokedBadge glow="cyan">Beta</SmokedBadge>
		<SmokedBadge glow="green">Live</SmokedBadge>
	</div>
</template>
