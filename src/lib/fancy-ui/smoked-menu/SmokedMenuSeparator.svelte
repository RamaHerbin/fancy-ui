<script lang="ts" module>
	export interface SmokedMenuSeparatorProps {
		/** Additional CSS classes. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from "$lib/utils.js";

	let { class: className = "" }: SmokedMenuSeparatorProps = $props();
</script>

<div role="separator" class={cn("fancy-smoked-menu-separator", className)}></div>

<style>
	/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
	   sets its color-scheme, so they follow the tone the engine resolved; before
	   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
	.fancy-smoked-menu-separator {
		--sg-line-16: light-dark(rgb(23 23 28 / 0.16), rgb(242 241 236 / 0.16));
	}

	/* A hairline etched into the glass: ivory fading out at both ends. */
	.fancy-smoked-menu-separator {
		flex: none;
		height: 1px;
		margin: 5px 10px;
		background: linear-gradient(
			90deg,
			transparent,
			var(--sg-line-16) 18%,
			var(--sg-line-16) 82%,
			transparent
		);
	}

	@media (forced-colors: active) {
		.fancy-smoked-menu-separator {
			background: CanvasText;
		}
	}
</style>
