<script lang="ts">
	import { smokedSweep } from "$lib/fancy-ui/smoked-sweep";

	const pages = [
		{ title: "Chapter one", body: "Turn the page: the glass covers the screen while it changes." },
		{ title: "Chapter two", body: "The page changed under the glass, then the glass moved on." },
	];

	let current = $state(0);
	let busy = $state(false);

	async function next() {
		// aria-disabled rather than disabled: the button keeps keyboard focus.
		if (busy) return;
		busy = true;
		await smokedSweep({
			onCovered: () => {
				current = (current + 1) % pages.length;
			},
		});
		busy = false;
	}
</script>

<div
	class="flex h-80 w-full flex-col items-center justify-center gap-4 rounded-2xl border border-white/10 bg-[#121018] p-6 text-center text-[#f2f1ec]"
>
	<h3 class="text-3xl font-semibold tracking-tight">{pages[current].title}</h3>
	<p class="max-w-sm text-sm text-[#f2f1ec]/60">{pages[current].body}</p>
	<button
		class="rounded-full bg-[#f2f1ec] px-4 py-2 text-sm font-medium text-[#121018] aria-disabled:opacity-60"
		onclick={next}
		aria-disabled={busy}
	>
		Next page
	</button>
</div>
