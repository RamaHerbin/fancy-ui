<script setup lang="ts">
// Mirrors src/lib/components/docs/examples/slide-to-confirm/BasicUsage.svelte (backdrop "none" keeps the capture deterministic).
import { ref } from "vue";
import { SlideToConfirm } from "fancy-ui-vue";

const slider = ref<InstanceType<typeof SlideToConfirm> | null>(null);
const done = ref(false);

function reset(): void {
	slider.value?.reset();
	done.value = false;
}
</script>

<template>
	<div class="flex w-full flex-col items-center justify-center gap-4 p-10">
		<SlideToConfirm
			ref="slider"
			label="Slide to pay €24"
			armed-label="Press again to pay"
			confirm-label="Paid"
			glow="green"
			backdrop="none"
			:on-confirm="() => (done = true)"
		/>
		<button
			type="button"
			class="text-muted-foreground hover:text-foreground text-xs underline underline-offset-4 disabled:opacity-40"
			:disabled="!done"
			@click="reset"
		>
			Reset
		</button>
	</div>
</template>
