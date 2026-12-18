<!--
	SeasonToggle — the visitor's switch for the seasonal dressing (snow and the
	light strand). A toggle button: `aria-pressed` says whether the dressing is
	on, and the name stays the same either way.

	It exists only while it can do something: after mount, in season, and with
	decorative motion running (when motion is paused the dressing is away
	anyway). Out of season nothing is rendered and no room is reserved.

	`variant`: `docs` matches the docs header's bordered icon buttons, `site`
	the dark site header's compact pill, `menu` the site's mobile menu (text
	label shown).
-->
<script lang="ts">
	import { onMount } from "svelte";
	import { t } from "$lib/stores";
	import { createSeasonState } from "./season.svelte.js";

	interface Props {
		variant?: "docs" | "site" | "menu";
		class?: string;
	}

	let { variant = "docs", class: className = "" }: Props = $props();

	const season = createSeasonState();
	let mounted = $state(false);
	onMount(() => (mounted = true));

	const visible = $derived(mounted && season.season !== null && !season.motionPaused);
	const label = $derived(t("a11y.season"));
</script>

{#if visible}
	<button
		type="button"
		class="season-toggle {variant === 'docs'
			? 'border-border bg-background text-foreground hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring h-9 w-9 shrink-0 items-center justify-center rounded-md border transition-colors focus-visible:ring-2 focus-visible:outline-none'
			: 'st fx-mono'} {className || (variant === 'docs' ? 'flex' : '')}"
		data-variant={variant}
		data-on={season.on || undefined}
		aria-pressed={season.on}
		aria-label={variant === "menu" ? undefined : label}
		title={variant === "menu" ? undefined : label}
		onclick={() => season.toggle()}
		data-season-toggle
	>
		<svg
			viewBox="0 0 24 24"
			width={variant === "docs" ? 16 : 13}
			height={variant === "docs" ? 16 : 13}
			fill="none"
			stroke="currentColor"
			stroke-width={variant === "docs" ? 1.8 : 2}
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<!-- Three crossing arms with a small chevron at each end. -->
			<path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5" />
			<path
				d="M14.6 3 12 5.5 9.4 3M21.09 9.75l-3.46-1 .86-3.5M18.49 18.75l-.86-3.5 3.46-1M9.4 21l2.6-2.5 2.6 2.5M2.91 14.25l3.46 1-.86 3.5M5.51 5.25l.86 3.5-3.46 1"
			/>
			{#if !season.on}
				<path d="M3.5 20.5 20.5 3.5" />
			{/if}
		</svg>
		{#if variant === "menu"}<span>{label}</span>{/if}
	</button>
{/if}

<style>
	/* Off: the glyph dims so the slash reads as "switched off". */
	.season-toggle:not([data-on]) svg {
		opacity: 0.65;
	}

	/* Site shell variants, after MotionToggle (`.mt`). */
	.st {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 7px;
		height: 30px;
		min-width: 30px;
		padding: 0 8px;
		border-radius: 8px;
		font-size: 10.5px;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--fx-ink-3, #8f8e89);
		box-shadow: inset 0 0 0 1px var(--fx-hairline, rgba(242, 241, 236, 0.1));
		cursor: pointer;
		transition:
			color 180ms var(--fx-ease, ease),
			background-color 180ms var(--fx-ease, ease);
	}

	.st[data-variant="menu"] {
		padding: 0 10px;
	}

	.st:hover {
		color: var(--fx-ink, #f2f1ec);
	}

	.st[data-on] {
		color: var(--fx-ink-2, #a8a7a1);
	}

	.st:focus-visible {
		outline: 1px solid var(--fx-ink, #f2f1ec);
		outline-offset: 2px;
	}
</style>
