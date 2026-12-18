<script lang="ts">
	import {
		SmokedDialog,
		SmokedDialogClose,
		SmokedDialogContent,
		SmokedDialogDescription,
		SmokedDialogTitle,
		SmokedDialogTrigger,
	} from "$lib/fancy-ui/smoked-dialog";

	const hues = ["cyan", "blue", "violet", "magenta", "green", "amber"];

	let open = $state(false);
	let glow = $state("violet");
	let alert = $state(false);
	let dismissible = $state(true);
	let backdrop = $state<"page" | "none">("page");
	let changes = $state(0);
</script>

<div class="flex w-full flex-col items-center gap-6 md:flex-row md:items-start">
	<div
		class="relative isolate flex min-h-[20rem] w-full flex-1 flex-col items-center justify-center gap-3 overflow-hidden rounded-3xl bg-[#0b0b10] p-8"
	>
		<div aria-hidden="true" class="pointer-events-none absolute inset-0 -z-10">
			<div
				class="absolute top-[12%] right-[16%] size-48 rounded-full bg-[#f5b544] opacity-60 blur-3xl"
			></div>
		</div>
		<SmokedDialog bind:open {alert} {dismissible} onOpenChange={() => changes++}>
			<SmokedDialogTrigger {glow}>Open the dialog</SmokedDialogTrigger>
			<SmokedDialogContent {glow} {backdrop}>
				<SmokedDialogTitle>{alert ? "Discard the draft?" : "Night glass"}</SmokedDialogTitle>
				<SmokedDialogDescription>
					{alert
						? "The changes since your last save are lost."
						: "A pane of smoked glass over the dimmed page. Press Escape or a button to close it."}
				</SmokedDialogDescription>
				<div class="mt-3 flex justify-end gap-2">
					<SmokedDialogClose size="sm">{alert ? "Keep editing" : "Close"}</SmokedDialogClose>
					{#if alert}
						<SmokedDialogClose size="sm" destructive>Discard</SmokedDialogClose>
					{/if}
				</div>
			</SmokedDialogContent>
		</SmokedDialog>
		<p class="text-xs text-[#f2f1ec]/60">open: {open} · changes: {changes}</p>
	</div>

	<div class="text-foreground flex w-full flex-col gap-4 text-sm md:w-64">
		<label class="flex flex-col gap-1">
			<span>Glow</span>
			<select bind:value={glow} class="border-border bg-background rounded-md border px-2 py-1">
				{#each hues as hue (hue)}
					<option value={hue}>{hue}</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span>Backdrop</span>
			<select bind:value={backdrop} class="border-border bg-background rounded-md border px-2 py-1">
				<option value="page">page</option>
				<option value="none">none</option>
			</select>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={alert} />
			<span>Alert</span>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={dismissible} />
			<span>Dismissible</span>
		</label>
	</div>
</div>
