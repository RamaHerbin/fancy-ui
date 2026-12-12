<script lang="ts">
	import { SlideToConfirm } from "$lib/fancy-ui/slide-to-confirm";

	let slider: ReturnType<typeof SlideToConfirm> | undefined = $state();
	let done = $state(false);
</script>

<div class="flex w-full flex-col items-center justify-center gap-4 p-10">
	<SlideToConfirm
		bind:this={slider}
		label="Slide to pay €24"
		armedLabel="Press again to pay"
		confirmLabel="Paid"
		glow="green"
		onConfirm={() => (done = true)}
	/>
	<button
		type="button"
		class="text-muted-foreground hover:text-foreground text-xs underline underline-offset-4 disabled:opacity-40"
		disabled={!done}
		onclick={() => {
			slider?.reset();
			done = false;
		}}
	>
		Reset
	</button>
</div>
