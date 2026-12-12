<script lang="ts">
	import {
		SmokedDialog,
		SmokedDialogClose,
		SmokedDialogContent,
		SmokedDialogDescription,
		SmokedDialogTitle,
		SmokedDialogTrigger,
	} from "$lib/fancy-ui/smoked-dialog";
	import { SmokedButton } from "$lib/fancy-ui/smoked-button";

	const id = $props.id();
	let open = $state(false);
	let field: HTMLInputElement | null = $state(null);
	let name = $state("Night shift");

	function save(event: SubmitEvent) {
		event.preventDefault();
		open = false;
	}
</script>

<div
	class="flex min-h-[16rem] w-full flex-col items-center justify-center gap-4 rounded-3xl bg-[#0b0b10] p-8"
>
	<SmokedDialog bind:open dismissible={false}>
		<SmokedDialogTrigger>Rename</SmokedDialogTrigger>
		<!-- Focus the field on open; Escape and outside presses do not close a half-typed form. -->
		<SmokedDialogContent initialFocus={field} glow="cyan">
			<form class="flex flex-col gap-3" onsubmit={save}>
				<SmokedDialogTitle>Rename the board</SmokedDialogTitle>
				<SmokedDialogDescription>Everyone with access sees the new name.</SmokedDialogDescription>
				<label for="{id}-name" class="sr-only">Board name</label>
				<input
					id="{id}-name"
					bind:this={field}
					bind:value={name}
					class="h-11 rounded-full border border-[#f2f1ec]/20 bg-black/30 px-4 text-sm text-[#f2f1ec] outline-none focus-visible:border-[#f2f1ec]/70"
				/>
				<div class="mt-2 flex justify-end gap-2">
					<SmokedDialogClose size="sm">Cancel</SmokedDialogClose>
					<SmokedButton size="sm" type="submit" glow="cyan">Save</SmokedButton>
				</div>
			</form>
		</SmokedDialogContent>
	</SmokedDialog>
	<p class="text-xs text-[#f2f1ec]/60">Board: {name}</p>
</div>
