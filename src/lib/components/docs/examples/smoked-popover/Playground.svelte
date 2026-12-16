<script lang="ts">
	import {
		SmokedPopover,
		SmokedPopoverTrigger,
		SmokedPopoverContent,
		type SmokedPopoverAlign,
		type SmokedPopoverSide,
	} from "$lib/fancy-ui/smoked-popover";

	const hues = ["cyan", "blue", "violet", "magenta", "green", "amber"];
	let open = $state(false);
	let side = $state<SmokedPopoverSide>("bottom");
	let align = $state<SmokedPopoverAlign>("center");
	let offset = $state(8);
	let glow = $state("violet");
	let dismissible = $state(true);
	let changes = $state(0);
</script>

<div class="flex w-full flex-col items-center gap-6 md:flex-row md:items-start">
	<div
		class="relative flex min-h-[30rem] w-full flex-1 flex-col items-center justify-center gap-3 rounded-3xl bg-[#0b0b10] p-8 py-40"
	>
		{#key `${side}-${align}`}
			<SmokedPopover
				bind:open
				{side}
				{align}
				{offset}
				{glow}
				{dismissible}
				onOpenChange={() => changes++}
			>
				<SmokedPopoverTrigger>Details</SmokedPopoverTrigger>
				<SmokedPopoverContent class="w-60 text-[#f2f1ec]/80">
					<p class="font-medium text-[#f2f1ec]">Night glass</p>
					<p class="mt-1">Side {side}, align {align}, a {offset} px neck.</p>
					{#if !dismissible}
						<button type="button" class="mt-3 text-xs underline" onclick={() => (open = false)}
							>Close</button
						>
					{/if}
				</SmokedPopoverContent>
			</SmokedPopover>
		{/key}
		<p class="absolute bottom-5 text-xs text-[#f2f1ec]/60">open: {open} · changes: {changes}</p>
	</div>

	<div class="text-foreground flex w-full flex-col gap-4 text-sm md:w-64">
		<label class="flex flex-col gap-1">
			<span>Side</span>
			<select bind:value={side} class="border-border bg-background rounded-md border px-2 py-1">
				{#each ["top", "right", "bottom", "left"] as s (s)}<option value={s}>{s}</option>{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span>Align</span>
			<select bind:value={align} class="border-border bg-background rounded-md border px-2 py-1">
				{#each ["start", "center", "end"] as a (a)}<option value={a}>{a}</option>{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span>Offset: {offset} px</span>
			<input type="range" min="2" max="20" bind:value={offset} />
		</label>
		<label class="flex flex-col gap-1">
			<span>Glow</span>
			<select bind:value={glow} class="border-border bg-background rounded-md border px-2 py-1">
				{#each hues as hue (hue)}<option value={hue}>{hue}</option>{/each}
			</select>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={dismissible} />
			<span>Dismissible</span>
		</label>
	</div>
</div>
