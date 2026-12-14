<script lang="ts">
	import SmokedDialog from "./SmokedDialog.svelte";
	import SmokedDialogTrigger from "./SmokedDialogTrigger.svelte";
	import SmokedDialogContent from "./SmokedDialogContent.svelte";
	import SmokedDialogTitle from "./SmokedDialogTitle.svelte";
	import SmokedDialogDescription from "./SmokedDialogDescription.svelte";
	import SmokedDialogClose from "./SmokedDialogClose.svelte";

	let {
		open = $bindable(false),
		alert = false,
		dismissible = true,
		titled = true,
		keepOpen = false,
		onOpenChange,
		tone,
	}: {
		open?: boolean;
		alert?: boolean;
		dismissible?: boolean;
		titled?: boolean;
		keepOpen?: boolean;
		onOpenChange?: (open: boolean) => void;
		tone?: "auto" | "night" | "day";
	} = $props();
</script>

<SmokedDialog bind:open {alert} {dismissible} {onOpenChange}>
	<SmokedDialogTrigger>Open</SmokedDialogTrigger>
	<SmokedDialogContent {tone}>
		{#if titled}
			<SmokedDialogTitle>Delete the board?</SmokedDialogTitle>
			<SmokedDialogDescription>Cards and notes go with it.</SmokedDialogDescription>
		{/if}
		<SmokedDialogClose destructive onclick={(e) => keepOpen && e.preventDefault()}>
			Delete
		</SmokedDialogClose>
		<SmokedDialogClose>Keep it</SmokedDialogClose>
	</SmokedDialogContent>
</SmokedDialog>
