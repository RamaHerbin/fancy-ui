<script lang="ts">
	import { SmokedButton } from "$lib/fancy-ui/smoked-button";
	import {
		SmokedToaster,
		smokedToast,
		type SmokedToastPosition,
		type SmokedToastVariant,
	} from "$lib/fancy-ui/smoked-toast";

	const positions: SmokedToastPosition[] = [
		"top-left",
		"top-center",
		"top-right",
		"bottom-left",
		"bottom-center",
		"bottom-right",
	];
	const variants: SmokedToastVariant[] = ["default", "success", "error", "info", "loading"];

	let position = $state<SmokedToastPosition>("bottom-right");
	let variant = $state<SmokedToastVariant>("default");
	let duration = $state(5000);
	let max = $state(3);
	let withDescription = $state(true);
	let withAction = $state(false);
	let n = 0;

	function show() {
		n += 1;
		smokedToast(`Notification ${n}`, {
			variant,
			description: withDescription ? "A second line with a little more detail." : undefined,
			action: withAction ? { label: "Open", onClick: () => {} } : undefined,
		});
	}
</script>

<div class="flex w-full flex-col items-center gap-6 md:flex-row md:items-start">
	<div class="flex flex-1 flex-wrap items-center justify-center gap-3 p-8">
		<SmokedButton onclick={show}>Show toast</SmokedButton>
		<SmokedButton onclick={() => smokedToast.dismiss()}>Dismiss all</SmokedButton>
	</div>

	<div class="text-foreground flex w-full flex-col gap-4 text-sm md:w-64">
		<label class="flex flex-col gap-1">
			<span>Position</span>
			<select bind:value={position} class="border-border bg-background rounded-md border px-2 py-1">
				{#each positions as p (p)}
					<option value={p}>{p}</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span>Variant</span>
			<select bind:value={variant} class="border-border bg-background rounded-md border px-2 py-1">
				{#each variants as v (v)}
					<option value={v}>{v}</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span>Duration: {duration} ms</span>
			<input type="range" min="2000" max="10000" step="500" bind:value={duration} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Max: {max}</span>
			<input type="range" min="1" max="5" bind:value={max} />
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={withDescription} />
			<span>Description</span>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={withAction} />
			<span>Action</span>
		</label>
	</div>
</div>

<SmokedToaster {position} {duration} {max} />
