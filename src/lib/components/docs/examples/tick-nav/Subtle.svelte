<script lang="ts">
	import { TickNav } from "$lib/fancy-ui/tick-nav";

	const items = [
		{ id: "about", label: "About" },
		{ id: "publications", label: "Publications" },
		{ id: "talks", label: "Talks" },
		{ id: "teaching", label: "Teaching" },
		{ id: "contact", label: "Contact" },
	];

	let value = $state("publications");
</script>

<div
	class="flex w-full justify-center rounded-xl bg-[#2a3031] py-8 text-white"
	style="--ft-accent: #f6c9a0; --tn-current-width: 52px; --tn-beam-duration: 180ms"
>
	<TickNav {items} bind:value variant="neon-subtle" minorTicks={1} ariaLabel="Sections" />
</div>
