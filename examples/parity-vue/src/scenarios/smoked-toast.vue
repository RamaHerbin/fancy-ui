<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/smoked-toast/BasicUsage.svelte (no toast is fired at rest, so the capture is deterministic; the toaster keeps its default page backdrop).
import { SmokedButton, SmokedToaster, smokedToast } from "fancy-ui-vue";

let count = 0;

function notify() {
	count += 1;
	smokedToast(`Draft ${count} saved`, {
		description: "Your changes are safe; you can close this tab.",
	});
}
</script>

<template>
	<div class="flex w-full flex-wrap items-center justify-center gap-3 px-4 py-12">
		<SmokedButton @click="notify">Save draft</SmokedButton>
		<SmokedButton
			@click="() => smokedToast.success('Published', { description: 'Live at /blog/night-glass' })"
		>
			Publish
		</SmokedButton>
		<SmokedButton
			@click="
				() =>
					smokedToast.error('Could not sync', {
						description: 'Check your connection and try again.',
					})
			"
		>
			Fail
		</SmokedButton>
	</div>
	<SmokedToaster />
</template>
