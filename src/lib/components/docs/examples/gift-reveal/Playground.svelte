<script lang="ts">
	import { GiftReveal } from "$lib/fancy-ui/gift-reveal";

	let open = $state(false);
	let color = $state("#26324d");
	let ribbonColor = $state("#e9d6ad");
	let glowColor = $state("#ffd28a");
	let size = $state(160);
	let speed = $state(1);
	let once = $state(false);
</script>

<div class="flex w-full flex-col items-center gap-6 md:flex-row md:items-start">
	<div class="flex flex-1 items-center justify-center rounded-xl bg-neutral-900 p-8">
		<GiftReveal bind:open {color} {ribbonColor} {glowColor} {size} {speed} {once}>
			<div class="w-48 rounded-xl bg-white p-4 text-center text-neutral-900 shadow-lg">
				<p class="text-sm font-semibold">Inside the box</p>
				<p class="mt-1 text-xs text-neutral-500">Any markup goes here.</p>
			</div>
		</GiftReveal>
	</div>

	<div class="text-foreground flex w-full flex-col gap-4 text-sm md:w-64">
		<label class="flex items-center justify-between gap-2">
			<span>Paper</span>
			<input type="color" bind:value={color} />
		</label>
		<label class="flex items-center justify-between gap-2">
			<span>Ribbon</span>
			<input type="color" bind:value={ribbonColor} />
		</label>
		<label class="flex items-center justify-between gap-2">
			<span>Light</span>
			<input type="color" bind:value={glowColor} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Size: {size}px</span>
			<input type="range" min="96" max="220" step="4" bind:value={size} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Speed: {speed.toFixed(2)}×</span>
			<input type="range" min="0.25" max="3" step="0.25" bind:value={speed} />
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={once} />
			<span>Open once</span>
		</label>
		<button
			type="button"
			class="border-border rounded-md border px-3 py-1.5"
			onclick={() => (open = !open)}
		>
			{open ? "Close" : "Open"}
		</button>
	</div>
</div>
