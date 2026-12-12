<script lang="ts">
	import {
		SmokedMenu,
		SmokedMenuTrigger,
		SmokedMenuContent,
		SmokedMenuItem,
		SmokedMenuSeparator,
		SmokedMenuSub,
		SmokedMenuSubTrigger,
		SmokedMenuSubContent,
	} from "$lib/fancy-ui/smoked-menu";
	import type { SmokedPopoverAlign, SmokedPopoverSide } from "$lib/fancy-ui/smoked-popover";

	const hues = ["cyan", "blue", "violet", "magenta", "green", "amber"];
	let open = $state(false);
	let side = $state<SmokedPopoverSide>("bottom");
	let align = $state<SmokedPopoverAlign>("start");
	let glow = $state("violet");
	let loop = $state(true);
	let rtl = $state(false);
	let last = $state("nothing");
</script>

<div class="flex w-full flex-col items-center gap-6 md:flex-row md:items-start">
	<div
		class="flex min-h-[32rem] w-full flex-1 flex-col items-center gap-3 rounded-3xl bg-[#0b0b10] p-8 pt-40"
		dir={rtl ? "rtl" : "ltr"}
	>
		{#key `${side}-${align}`}
			<SmokedMenu bind:open {side} {align} {glow} {loop}>
				<SmokedMenuTrigger>Edit</SmokedMenuTrigger>
				<SmokedMenuContent>
					<SmokedMenuItem shortcut="⌘Z" onSelect={() => (last = "Undo")}>Undo</SmokedMenuItem>
					<SmokedMenuItem shortcut="⇧⌘Z" onSelect={() => (last = "Redo")}>Redo</SmokedMenuItem>
					<SmokedMenuSeparator />
					<SmokedMenuSub>
						<SmokedMenuSubTrigger>Arrange</SmokedMenuSubTrigger>
						<SmokedMenuSubContent>
							<SmokedMenuItem onSelect={() => (last = "Bring forward")}
								>Bring forward</SmokedMenuItem
							>
							<SmokedMenuItem onSelect={() => (last = "Send back")}>Send back</SmokedMenuItem>
							<SmokedMenuSub>
								<SmokedMenuSubTrigger>Align</SmokedMenuSubTrigger>
								<SmokedMenuSubContent>
									<SmokedMenuItem onSelect={() => (last = "Left")}>Left</SmokedMenuItem>
									<SmokedMenuItem onSelect={() => (last = "Centre")}>Centre</SmokedMenuItem>
									<SmokedMenuItem onSelect={() => (last = "Right")}>Right</SmokedMenuItem>
								</SmokedMenuSubContent>
							</SmokedMenuSub>
						</SmokedMenuSubContent>
					</SmokedMenuSub>
					<SmokedMenuItem variant="destructive" shortcut="⌫" onSelect={() => (last = "Delete")}
						>Delete</SmokedMenuItem
					>
				</SmokedMenuContent>
			</SmokedMenu>
		{/key}
		<p class="mt-auto text-xs text-[#f2f1ec]/60">open: {open} · last: {last}</p>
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
			<span>Glow</span>
			<select bind:value={glow} class="border-border bg-background rounded-md border px-2 py-1">
				{#each hues as hue (hue)}<option value={hue}>{hue}</option>{/each}
			</select>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={loop} />
			<span>Loop</span>
		</label>
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={rtl} />
			<span>Right to left</span>
		</label>
	</div>
</div>
