<script lang="ts">
	import {
		SmokedActionButton,
		type SmokedActionButtonSize,
	} from "$lib/fancy-ui/smoked-action-button";

	const hues = ["cyan", "blue", "violet", "magenta", "green", "amber"];
	const sizes: SmokedActionButtonSize[] = ["sm", "md", "lg"];

	let label = $state("Deploy");
	let pendingLabel = $state("Deploying");
	let size = $state<SmokedActionButtonSize>("md");
	let glow = $state("violet");
	let duration = $state(2000);
	let fails = $state(false);
	let disabled = $state(false);

	function run() {
		const ms = duration;
		const reject = fails;
		return new Promise((ok, no) =>
			setTimeout(() => (reject ? no(new Error("failed")) : ok(null)), ms)
		);
	}
</script>

<div class="flex w-full flex-col items-center gap-6 md:flex-row md:items-start">
	<div class="flex min-h-48 flex-1 items-center justify-center p-8">
		<SmokedActionButton onAction={run} {pendingLabel} {size} {glow} {disabled}>
			{label}
		</SmokedActionButton>
	</div>

	<div class="text-foreground flex w-full flex-col gap-4 text-sm md:w-64">
		<label class="flex flex-col gap-1">
			<span>Label</span>
			<input bind:value={label} class="border-border bg-background rounded-md border px-2 py-1" />
		</label>
		<label class="flex flex-col gap-1">
			<span>Pending label</span>
			<input
				bind:value={pendingLabel}
				class="border-border bg-background rounded-md border px-2 py-1"
			/>
		</label>
		<label class="flex flex-col gap-1">
			<span>Size</span>
			<select bind:value={size} class="border-border bg-background rounded-md border px-2 py-1">
				{#each sizes as s (s)}
					<option value={s}>{s}</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span>Glow</span>
			<select bind:value={glow} class="border-border bg-background rounded-md border px-2 py-1">
				{#each hues as hue (hue)}
					<option value={hue}>{hue}</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span>Action takes {(duration / 1000).toFixed(1)} s</span>
			<input type="range" min="200" max="5000" step="100" bind:value={duration} />
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={fails} />
			<span>The action fails</span>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={disabled} />
			<span>Disabled</span>
		</label>
	</div>
</div>
