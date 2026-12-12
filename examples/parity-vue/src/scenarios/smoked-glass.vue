<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/smoked-glass/BasicUsage.svelte (backdrop "none" keeps the capture deterministic).
import { SmokedGlass } from "fancy-ui-vue";
</script>

<template>
	<div class="flex w-full items-center justify-center p-8">
		<SmokedGlass interactive glow="cyan" backdrop="none" class="w-full max-w-sm rounded-3xl p-6">
			<p class="font-mono text-xs tracking-[0.2em] uppercase opacity-60">Night shift</p>
			<h3 class="mt-2 text-xl font-semibold tracking-tight">Smoked glass</h3>
			<p class="mt-2 text-sm leading-relaxed opacity-80">
				Press anywhere on the glass: the light starts where you press and spreads through its
				thickness.
			</p>
		</SmokedGlass>
	</div>
</template>
