<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/gift-reveal/BasicUsage.svelte.
import { GiftReveal } from "fancy-ui-vue";
</script>

<template>
	<div class="flex justify-center py-6">
		<GiftReveal label="Open the gift">
			<div class="bg-card text-card-foreground w-52 rounded-xl border p-4 text-center shadow-lg">
				<p class="text-sm font-semibold">Thank you</p>
				<p class="text-muted-foreground mt-1 text-xs">For being part of this year.</p>
			</div>
		</GiftReveal>
	</div>
</template>
