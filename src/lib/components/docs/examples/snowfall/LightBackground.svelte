<script lang="ts">
	import { Snowfall } from "$lib/fancy-ui/snowfall";
</script>

<!-- A dark flake colour switches `blend="auto"` to painting over the page, so it reads on white. -->
<div
	class="relative flex h-80 w-full items-end overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-b from-white to-slate-100 p-8"
>
	<Snowfall color="#5b6a80" />
	<p class="relative text-2xl font-medium tracking-tight text-slate-900">First light</p>
</div>
