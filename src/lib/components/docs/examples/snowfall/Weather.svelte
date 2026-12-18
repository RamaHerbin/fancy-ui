<script lang="ts">
	import { Snowfall } from "$lib/fancy-ui/snowfall";
</script>

<div class="grid w-full gap-4 md:grid-cols-2">
	<div class="relative h-64 overflow-hidden rounded-xl bg-slate-950 p-6">
		<Snowfall density={14} speed={0.6} wind={0} glow={0.8} size={1.2} />
		<p class="relative text-sm font-medium text-slate-300">Calm night</p>
	</div>
	<div class="relative h-64 overflow-hidden rounded-xl bg-slate-900 p-6">
		<Snowfall density={110} speed={1.8} wind={0.7} size={0.9} seed={4} />
		<p class="relative text-sm font-medium text-slate-300">Blizzard</p>
	</div>
</div>
