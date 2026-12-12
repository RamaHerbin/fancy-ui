<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/smoked-toast/BasicUsage.svelte (backdrop "none"; no toast is fired, so the capture is deterministic).
import { SmokedButton, SmokedToaster, smokedToast } from "fancy-ui-vue";
</script>

<template>
	<div class="flex w-full flex-wrap items-center justify-center gap-3 px-4 py-12">
		<SmokedButton
			backdrop="none"
			@click="() => smokedToast('Draft saved', { description: 'Your changes are safe.' })"
		>
			Save draft
		</SmokedButton>
		<SmokedButton backdrop="none" @click="() => smokedToast.success('Published')">
			Publish
		</SmokedButton>
	</div>
	<SmokedToaster backdrop="none" />
</template>
