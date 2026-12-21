<script lang="ts">
	import { BgSea } from "$lib/fancy-ui/bg-sea";
</script>

<section class="relative h-[32rem] w-full overflow-hidden rounded-2xl">
	<BgSea choppiness={1.2} glint={1.4} tilt={-2}>
		<div
			class="flex h-full flex-col items-center justify-center gap-5 bg-[radial-gradient(60%_45%_at_50%_50%,rgb(0_0_0/0.7)_45%,transparent),linear-gradient(to_bottom,rgb(0_0_0/0.6),rgb(0_0_0/0.4),rgb(0_0_0/0.5))] px-6 text-center"
		>
			<p class="text-xs font-medium tracking-[0.3em] text-white uppercase">Coastal studio</p>
			<h1 class="max-w-xl text-4xl font-semibold tracking-tight text-white md:text-5xl">
				Made where the water meets the evening
			</h1>
			<a
				href="#work"
				class="rounded-full bg-white px-5 py-2.5 text-sm font-medium text-black transition-colors hover:bg-white/85"
			>
				See the work
			</a>
		</div>
	</BgSea>
</section>
