<script lang="ts">
	import {
		SmokedDialog,
		SmokedDialogClose,
		SmokedDialogContent,
		SmokedDialogDescription,
		SmokedDialogTitle,
		SmokedDialogTrigger,
	} from "$lib/fancy-ui/smoked-dialog";

	let deleted = $state(0);
</script>

<div
	class="flex min-h-[16rem] w-full flex-col items-center justify-center gap-4 rounded-3xl bg-[#0b0b10] p-8"
>
	<SmokedDialog alert>
		<SmokedDialogTrigger glow="magenta">Delete the board</SmokedDialogTrigger>
		<SmokedDialogContent glow="magenta">
			<SmokedDialogTitle>Delete “Night shift”?</SmokedDialogTitle>
			<SmokedDialogDescription>
				Its 42 cards and every note on them go too. This cannot be undone.
			</SmokedDialogDescription>
			<div class="mt-3 flex justify-end gap-2">
				<!-- Focus starts here: the first Close that is not destructive. -->
				<SmokedDialogClose size="sm">Keep it</SmokedDialogClose>
				<SmokedDialogClose size="sm" destructive onclick={() => deleted++}>Delete</SmokedDialogClose
				>
			</div>
		</SmokedDialogContent>
	</SmokedDialog>
	<p class="text-xs text-[#f2f1ec]/60" role="status">
		{deleted ? `Deleted ${deleted} time${deleted === 1 ? "" : "s"}` : "Nothing deleted yet"}
	</p>
</div>
