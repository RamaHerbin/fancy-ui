<script lang="ts">
	import { SmokedGlass } from "$lib/fancy-ui/smoked-glass";
</script>

<div class="flex w-full items-center justify-center p-8">
	<SmokedGlass interactive glow="cyan" class="w-full max-w-sm rounded-3xl p-6">
		<p class="font-mono text-xs tracking-[0.2em] uppercase opacity-60">Night shift</p>
		<h3 class="mt-2 text-xl font-semibold tracking-tight">Smoked glass</h3>
		<p class="mt-2 text-sm leading-relaxed opacity-80">
			Press anywhere on the glass: the light starts where you press and spreads through its
			thickness.
		</p>
	</SmokedGlass>
</div>
