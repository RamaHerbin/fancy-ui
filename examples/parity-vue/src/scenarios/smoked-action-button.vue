<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/smoked-action-button/BasicUsage.svelte (captured idle, before any press).
import { SmokedActionButton } from "fancy-ui-vue";

const publish = () => new Promise((resolve) => setTimeout(resolve, 1800));
</script>

<template>
	<div class="flex w-full items-center justify-center p-10">
		<SmokedActionButton :on-action="publish" pending-label="Publishing" success-label="Published">
			Publish
		</SmokedActionButton>
	</div>
</template>
