<script lang="ts">
	import {
		SmokedPopover,
		SmokedPopoverTrigger,
		SmokedPopoverContent,
		type SmokedPopoverSide,
	} from "$lib/fancy-ui/smoked-popover";

	const sides: SmokedPopoverSide[] = ["top", "right", "bottom", "left"];
</script>

<!-- Each popover is not portalled: the stage leaves room on every side. -->
<div
	class="grid w-full grid-cols-2 place-items-center gap-x-6 gap-y-40 rounded-3xl bg-[#0b0b10] px-6 py-40 sm:grid-cols-4 sm:gap-y-6"
>
	{#each sides as side (side)}
		<SmokedPopover {side} glow={side === "top" ? "cyan" : side === "left" ? "amber" : "violet"}>
			<SmokedPopoverTrigger class="capitalize">{side}</SmokedPopoverTrigger>
			<SmokedPopoverContent class="w-44 text-[#f2f1ec]/80">
				Grew out of the {side} edge of its trigger.
			</SmokedPopoverContent>
		</SmokedPopover>
	{/each}
</div>
