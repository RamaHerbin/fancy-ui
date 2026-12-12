<script lang="ts">
	import {
		SmokedMenu,
		SmokedMenuTrigger,
		SmokedMenuContent,
		SmokedMenuCheckboxItem,
		SmokedMenuRadioGroup,
		SmokedMenuRadioItem,
		SmokedMenuLabel,
		SmokedMenuSeparator,
	} from "$lib/fancy-ui/smoked-menu";

	let grid = $state(true);
	let rulers = $state(false);
	let snap = $state(true);
	let zoom = $state("fit");
</script>

<div
	class="flex min-h-[26rem] w-full flex-col items-center gap-4 rounded-3xl bg-[#0b0b10] px-6 pt-12"
>
	<SmokedMenu glow="cyan">
		<SmokedMenuTrigger>View</SmokedMenuTrigger>
		<SmokedMenuContent>
			<SmokedMenuLabel>Show</SmokedMenuLabel>
			<SmokedMenuCheckboxItem bind:checked={grid} shortcut="⌘'">Grid</SmokedMenuCheckboxItem>
			<SmokedMenuCheckboxItem bind:checked={rulers} shortcut="⌘R">Rulers</SmokedMenuCheckboxItem>
			<SmokedMenuCheckboxItem bind:checked={snap}>Snap to grid</SmokedMenuCheckboxItem>
			<SmokedMenuSeparator />
			<SmokedMenuLabel>Zoom</SmokedMenuLabel>
			<SmokedMenuRadioGroup bind:value={zoom} label="Zoom">
				<SmokedMenuRadioItem value="fit">Fit to screen</SmokedMenuRadioItem>
				<SmokedMenuRadioItem value="50">50 %</SmokedMenuRadioItem>
				<SmokedMenuRadioItem value="100">100 %</SmokedMenuRadioItem>
			</SmokedMenuRadioGroup>
		</SmokedMenuContent>
	</SmokedMenu>
	<p class="mt-auto pb-6 text-xs text-[#f2f1ec]/60">
		grid {grid ? "on" : "off"} · rulers {rulers ? "on" : "off"} · snap {snap ? "on" : "off"} · zoom {zoom}
	</p>
</div>
