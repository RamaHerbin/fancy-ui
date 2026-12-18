<script lang="ts" module>
	export interface TextGenerateEffectProps {
		words: string;
		filter?: boolean;
		duration?: number;
		delay?: number;
		stagger?: number;
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from "$lib/utils.js";
	import { untrack } from "svelte";

	let {
		words,
		filter = true,
		duration = 0.7,
		delay = 0,
		stagger = 200,
		class: className,
	}: TextGenerateEffectProps = $props();

	let wordsArray = $derived(words.split(" "));

	// How many words are revealed, tagged with the text it counts for. A new
	// `words` value reads as zero until its own reveal advances, so replaced
	// text starts hidden and fades in with the same stagger.
	let reveal = $state({ words: "", count: 0 });
	let revealed = $derived(reveal.words === words ? reveal.count : 0);

	// One reveal per `words` value. The delay and stagger are read when the
	// run starts, not tracked, so changing them does not restart the sequence.
	$effect(() => {
		const current = words;
		const count = wordsArray.length;
		const timers: ReturnType<typeof setTimeout>[] = [];

		const timeout = setTimeout(
			() => {
				const step = untrack(() => stagger);
				for (let index = 0; index < count; index++) {
					timers.push(
						setTimeout(() => {
							reveal = { words: current, count: index + 1 };
						}, index * step)
					);
				}
			},
			untrack(() => delay)
		);

		return () => {
			clearTimeout(timeout);
			timers.forEach(clearTimeout);
		};
	});
</script>

<div class={cn("text-generate-effect leading-snug tracking-wide", className)}>
	<div>
		{#each wordsArray as word, idx (word + idx)}
			<span
				class="tge-word inline-block"
				style:--tge-duration="{duration}s"
				style:--tge-blur={filter ? "blur(10px)" : "none"}
				style:opacity={idx < revealed ? "1" : null}
				style:filter={idx < revealed ? (filter ? "blur(0px)" : "none") : null}
			>
				{word}&nbsp;
			</span>
		{/each}
	</div>
</div>

<style>
	/* The resting state is the ungated default: every word visible and sharp.
	   The hidden start and the fade belong to the no-preference gate; the
	   revealed words carry opacity/filter inline, which wins inside the gate. */
	@media (prefers-reduced-motion: no-preference) {
		.tge-word {
			opacity: 0;
			filter: var(--tge-blur, none);
			transition:
				opacity var(--tge-duration, 0.7s),
				filter var(--tge-duration, 0.7s);
		}
	}
</style>
