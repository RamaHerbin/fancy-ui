<!-- Test-only rig: a popover wired as a consumer would. Not collected by Vitest. -->
<script lang="ts">
	import SmokedPopover from "./SmokedPopover.svelte";
	import SmokedPopoverTrigger from "./SmokedPopoverTrigger.svelte";
	import SmokedPopoverContent from "./SmokedPopoverContent.svelte";

	let {
		open = $bindable(false),
		onOpenChange,
		dismissible = true,
		label,
		tone,
	}: {
		open?: boolean;
		onOpenChange?: (open: boolean) => void;
		dismissible?: boolean;
		label?: string;
		tone?: "auto" | "night" | "day";
	} = $props();
</script>

<button type="button" data-testid="outside">Outside</button>
<SmokedPopover bind:open {onOpenChange} {dismissible} {tone}>
	<SmokedPopoverTrigger>Share</SmokedPopoverTrigger>
	<SmokedPopoverContent {label}>
		<p>Panel text</p>
		<button type="button" data-testid="inner">Copy</button>
	</SmokedPopoverContent>
</SmokedPopover>
