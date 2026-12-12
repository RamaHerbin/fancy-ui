<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/smoked-popover/BasicUsage.svelte (no page backdrop, so the capture is deterministic).
import { SmokedPopover, SmokedPopoverTrigger, SmokedPopoverContent } from "fancy-ui-vue";
</script>

<template>
	<div class="flex min-h-[24rem] w-full justify-center p-10">
		<SmokedPopover backdrop="none">
			<SmokedPopoverTrigger>Share</SmokedPopoverTrigger>
			<SmokedPopoverContent class="w-72">
				<p class="font-medium">Share this board</p>
				<p class="mt-1">Anyone with the link can view it. Editing stays with you.</p>
			</SmokedPopoverContent>
		</SmokedPopover>
	</div>
</template>
