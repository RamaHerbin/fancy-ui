<script lang="ts">
	import {
		SmokedPopover,
		SmokedPopoverTrigger,
		SmokedPopoverContent,
	} from "$lib/fancy-ui/smoked-popover";

	let open = $state(false);
	let name = $state("Night glass");
	let draft = $state("");

	function save(event: SubmitEvent) {
		event.preventDefault();
		if (draft.trim()) name = draft.trim();
		open = false;
	}
</script>

<div
	class="flex min-h-[20rem] w-full flex-col items-center gap-4 rounded-3xl bg-[#0b0b10] px-6 pt-12"
>
	<p class="text-sm text-[#f2f1ec]/70">Board: <span class="text-[#f2f1ec]">{name}</span></p>
	<SmokedPopover bind:open glow="green" onOpenChange={(o) => o && (draft = name)}>
		<SmokedPopoverTrigger>Rename</SmokedPopoverTrigger>
		<SmokedPopoverContent label="Rename the board" class="w-64">
			<form class="flex flex-col gap-3" onsubmit={save}>
				<label class="flex flex-col gap-1.5 text-xs text-[#f2f1ec]/70">
					Name
					<input
						bind:value={draft}
						class="h-9 rounded-full border border-[#f2f1ec]/15 bg-black/25 px-3 text-sm text-[#f2f1ec] outline-none focus-visible:border-[#f2f1ec]/60"
					/>
				</label>
				<div class="flex justify-end gap-2">
					<button
						type="button"
						class="h-8 rounded-full px-3 text-xs text-[#f2f1ec]/70 hover:text-[#f2f1ec]"
						onclick={() => (open = false)}>Cancel</button
					>
					<button
						type="submit"
						class="h-8 rounded-full bg-[#f2f1ec] px-4 text-xs font-medium text-[#101014]"
						>Save</button
					>
				</div>
			</form>
		</SmokedPopoverContent>
	</SmokedPopover>
</div>
