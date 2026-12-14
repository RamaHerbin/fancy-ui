<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";

	export interface SmokedMenuLabelOwnProps {
		/** The heading's text. */
		children?: Snippet;
		/** Additional CSS classes. */
		class?: string;
	}

	export type SmokedMenuLabelProps = SmokedMenuLabelOwnProps &
		Omit<HTMLAttributes<HTMLDivElement>, keyof SmokedMenuLabelOwnProps>;
</script>

<script lang="ts">
	import { cn } from "$lib/utils.js";

	let { children, class: className = "", ...rest }: SmokedMenuLabelProps = $props();
</script>

<!-- A heading inside the menu: never focusable, skipped by the keys. -->
<div {...rest} class={cn("fancy-smoked-menu-label", className)}>
	{@render children?.()}
</div>

<style>
	/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
	   sets its color-scheme, so they follow the tone the engine resolved; before
	   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
	.fancy-smoked-menu-label {
		--sg-ink-50: light-dark(rgb(23 23 28 / 0.68), rgb(242 241 236 / 0.5));
	}

	.fancy-smoked-menu-label {
		padding: 8px 10px 4px;
		font-size: 11px;
		font-weight: 500;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--sg-ink-50);
		user-select: none;
	}

	@media (forced-colors: active) {
		.fancy-smoked-menu-label {
			color: GrayText;
		}
	}
</style>
