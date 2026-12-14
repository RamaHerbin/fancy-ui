<script lang="ts" module>
	import type { GlassTone } from "../_internals/glass/glass-engine.js";
	import type { HTMLAttributes } from "svelte/elements";
	import type { GlassBackdrop } from "../_internals/glass/glass-engine.js";
	import type { SmokedTabsOption } from "./smoked-tabs-core.js";

	export type { SmokedTabsOption };

	export interface SmokedTabsProps extends Omit<
		HTMLAttributes<HTMLDivElement>,
		"class" | "role" | "children"
	> {
		/** The selected option's value. Bindable. */
		value?: string;
		/** The options, in order. `id` and `controls` wire a tab to the panel it shows. */
		options?: SmokedTabsOption[];
		/** Called with the new value whenever the selection changes. */
		onValueChange?: (value: string) => void;
		/**
		 * `"automatic"`: the arrow keys select as they move focus. `"manual"`: they only move
		 * focus; Enter or Space selects.
		 */
		activation?: "automatic" | "manual";
		/** Accessible name of the tablist. */
		label?: string;
		/** Press-light colour: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
		glow?: string;
		/**
		 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
		 * `"auto"`: picked from what is behind the glass, again when the theme changes.
		 */
		tone?: GlassTone;
		/**
		 * What the glass shows through: `"none"` (flat smoke), an `<img>` or `<canvas>` on the
		 * page (sampled where it sits), a detached image/canvas/bitmap, or a provider object.
		 */
		backdrop?: GlassBackdrop;
		/** Additional CSS classes on the tablist. Set the corner radius here (`rounded-*`). */
		class?: string;
		/** The tablist element. */
		ref?: HTMLDivElement | null;
	}
</script>

<script lang="ts">
	import { untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import { createReducedMotion } from "../_internals/motion/media-query.svelte.js";
	import {
		attachGlass,
		type GlassShape,
		type GlassView,
	} from "../_internals/glass/glass-engine.js";
	import {
		SMOKED_TABS_LENS_DAMPING,
		SMOKED_TABS_LENS_FREQUENCY,
		SMOKED_TABS_LENS_INSET,
		smokedTabsIndexOf,
		smokedTabsLensRect,
		smokedTabsMove,
		smokedTabsTabStop,
	} from "./smoked-tabs-core.js";

	let {
		value = $bindable(),
		options = [],
		onValueChange,
		activation = "automatic",
		label,
		glow = "violet",
		tone = "auto",
		backdrop = "none",
		class: className = "",
		ref = $bindable(null),
		...rest
	}: SmokedTabsProps = $props();

	/** How long a keyboard selection keeps the lens lit, ms. */
	const KEY_LIGHT_MS = 160;

	/** A touch more smoke than a card: the labels sit on it edge to edge. */
	const GLASS_SMOKE = 0.66;
	const GLASS_FROST = 0.5;

	let canvas: HTMLCanvasElement;
	let view: GlassView | null = $state.raw(null);
	let track: GlassShape | null = null;
	let lens: GlassShape | null = null;
	let resize: ResizeObserver | null = null;
	let layoutTick = $state(0);
	let focusIndex = $state(-1);
	let lightTimer: ReturnType<typeof setTimeout> | undefined;

	const selectedIndex = $derived(smokedTabsIndexOf(options, value));
	// The roving tab stop: while focus is in the tablist, the option it last
	// landed on (if still enabled); otherwise the selected one, otherwise the
	// first enabled one. Focus that leaves the tablist forgets its option, so
	// coming back lands on the selection.
	const tabStop = $derived(
		focusIndex >= 0 && focusIndex < options.length && !options[focusIndex]!.disabled
			? focusIndex
			: smokedTabsTabStop(options, value)
	);

	const reduced = createReducedMotion();
	$effect(() => reduced.start());

	function tabs(): HTMLButtonElement[] {
		return ref ? [...ref.querySelectorAll<HTMLButtonElement>(":scope > [role='tab']")] : [];
	}

	function radiusOf(el: Element): number {
		return parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
	}

	/** Calls `onChange` when a `dir` attribute changes on `el` or an ancestor. */
	function observeDir(el: Element, onChange: () => void): MutationObserver | null {
		if (typeof MutationObserver === "undefined") return null;
		const mo = new MutationObserver((records) => {
			if (records.some((r) => r.target.contains(el))) onChange();
		});
		mo.observe(el.ownerDocument.documentElement, {
			attributes: true,
			attributeFilter: ["dir"],
			subtree: true,
		});
		return mo;
	}

	// One view per mount: the track body. The lens is added by the effect below.
	$effect(() => {
		const host = ref;
		if (!host || !canvas) return;
		const v = untrack(() =>
			attachGlass({
				tone,
				host,
				canvas,
				backdrop,
				reducedMotion: reduced.current,
				smoke: GLASS_SMOKE,
				frost: GLASS_FROST,
			})
		);
		if (!v) return;
		track = untrack(() =>
			v.addShape(null, { kind: "body", radius: radiusOf(host), swell: true, press: false, glow })
		);
		// Option boxes move without the tablist resizing (a label that changes,
		// a web font that loads): watch the tabs too.
		const ro =
			typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => layoutTick++);
		ro?.observe(host);
		resize = ro;
		// A change of writing direction moves the tabs without resizing them.
		const dir = observeDir(host, () => layoutTick++);
		view = v;
		return () => {
			ro?.disconnect();
			dir?.disconnect();
			resize = null;
			clearTimeout(lightTimer);
			view = null;
			track = null;
			lens = null;
			v.detach();
		};
	});

	$effect(() => {
		view?.update({ tone, backdrop, reducedMotion: reduced.current });
	});

	$effect(() => {
		track?.update({ glow });
	});

	// The lens: the selected option's box, clamped inside the track. A change of
	// selection slides it with the layout spring (a slight overshoot); the engine
	// squashes it against an end rather than letting it leave the track.
	$effect(() => {
		const v = view;
		const host = ref;
		const i = selectedIndex;
		void layoutTick;
		void options.length;
		const g = glow;
		if (!v || !host) return;
		const tab = i >= 0 ? tabs()[i] : undefined;
		untrack(() => {
			if (!tab) {
				lens?.remove();
				lens = null;
				return;
			}
			const rect = smokedTabsLensRect(
				{ x: tab.offsetLeft, y: tab.offsetTop, width: tab.offsetWidth, height: tab.offsetHeight },
				{ width: host.offsetWidth, height: host.offsetHeight }
			);
			const spec = {
				kind: "lens" as const,
				rect,
				radius: Math.max(radiusOf(host) - SMOKED_TABS_LENS_INSET, 0),
				glow: g,
				swell: false,
				press: true,
				layoutFrequency: SMOKED_TABS_LENS_FREQUENCY,
				layoutDamping: SMOKED_TABS_LENS_DAMPING,
			};
			if (lens) lens.update(spec);
			else lens = v.addShape(null, spec);
		});
	});

	// Observe every tab, including ones that arrive after mount (observing an
	// element twice is a no-op).
	$effect(() => {
		void options.length;
		if (!view) return;
		for (const tab of tabs()) resize?.observe(tab);
		untrack(() => layoutTick++);
	});

	/** Light the lens from a tab's centre: the keyboard twin of a pointer press. */
	function lightFrom(tab: HTMLElement | undefined): void {
		if (!lens || !tab) return;
		const r = tab.getBoundingClientRect();
		lens.press(r.left + r.width / 2, r.top + r.height / 2);
		clearTimeout(lightTimer);
		lightTimer = setTimeout(() => lens?.release(), KEY_LIGHT_MS);
	}

	function select(i: number): void {
		const option = options[i];
		if (!option || option.disabled) return;
		focusIndex = i;
		if (value === option.value) return;
		value = option.value;
		onValueChange?.(option.value);
	}

	function handleClick(i: number, event: MouseEvent): void {
		select(i);
		// A click with no pointer behind it (Enter / Space) lights from the centre.
		if (event.detail === 0) lightFrom(event.currentTarget as HTMLElement);
	}

	function handleFocusout(
		event: FocusEvent & { currentTarget: EventTarget & HTMLDivElement }
	): void {
		rest.onfocusout?.(event);
		const next = event.relatedTarget;
		if (!(next instanceof Node) || !ref?.contains(next)) focusIndex = -1;
	}

	function handleKeydown(event: KeyboardEvent): void {
		const all = tabs();
		const from = all.indexOf(event.target as HTMLButtonElement);
		if (from < 0) return;
		const rtl = !!ref && getComputedStyle(ref).direction === "rtl";
		const to = smokedTabsMove(options, from, event.key, rtl);
		if (to < 0) return;
		event.preventDefault();
		focusIndex = to;
		all[to]?.focus();
		if (activation === "automatic" && to !== selectedIndex) {
			select(to);
			lightFrom(all[to]);
		}
	}
</script>

<div
	bind:this={ref}
	{...rest}
	role="tablist"
	aria-label={label}
	aria-orientation="horizontal"
	class={cn(
		"fancy-smoked-tabs relative isolate inline-flex items-center gap-1 rounded-full p-1",
		className
	)}
	data-glass-host=""
	data-glass-tone={tone === "auto" ? undefined : tone}
	data-activation={activation}
	onkeydown={handleKeydown}
	onfocusout={handleFocusout}
>
	<canvas
		bind:this={canvas}
		class="fancy-smoked-tabs-canvas"
		aria-hidden="true"
		data-glass-canvas=""
	></canvas>
	{#each options as option, i (option.value)}
		{@const selected = i === selectedIndex}
		<button
			type="button"
			role="tab"
			id={option.id}
			aria-controls={option.controls}
			aria-selected={selected}
			tabindex={i === tabStop ? 0 : -1}
			disabled={option.disabled}
			data-state={selected ? "active" : "inactive"}
			data-value={option.value}
			class="fancy-smoked-tabs-tab relative inline-flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-full px-4 text-sm font-medium whitespace-nowrap select-none"
			onclick={(event) => handleClick(i, event)}
			onfocus={() => (focusIndex = i)}
		>
			{option.label}
		</button>
	{/each}
</div>

<style>
	/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
	   sets its color-scheme, so they follow the tone the engine resolved; before
	   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
	.fancy-smoked-tabs {
		--sg-edge-14: light-dark(rgb(23 23 28 / 0.12), rgb(242 241 236 / 0.14));
		--sg-edge-18: light-dark(rgb(23 23 28 / 0.15), rgb(242 241 236 / 0.18));
		--sg-edge-top-16: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.16));
		--sg-edge-top-22: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.22));
		--sg-ink: light-dark(#17171c, #f2f1ec);
		--sg-ink-30: light-dark(rgb(23 23 28 / 0.52), rgb(242 241 236 / 0.3));
		--sg-ink-62: light-dark(rgb(23 23 28 / 0.76), rgb(242 241 236 / 0.62));
		--sg-ink-86: light-dark(rgb(23 23 28 / 0.95), rgb(242 241 236 / 0.86));
		--sg-line-10: light-dark(rgb(23 23 28 / 0.1), rgb(242 241 236 / 0.1));
		--sg-ring: light-dark(#17171c, #f2f1ec);
		--sg-shadow-45: light-dark(rgb(22 24 36 / 0.14), rgb(0 0 0 / 0.45));
		--sg-sheen-06: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.06));
		--sg-surface-82: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.82));
	}

	[data-glass-host][data-glass-tone="night"] {
		color-scheme: dark;
	}

	[data-glass-host][data-glass-tone="day"] {
		color-scheme: light;
	}

	.fancy-smoked-tabs {
		color: var(--sg-ink);
		outline: none;
	}

	/* The engine draws into a canvas larger than the host by the shadow bleed
	   (24 px each side), behind the tabs. */
	.fancy-smoked-tabs-canvas {
		position: absolute;
		inset: -24px;
		width: calc(100% + 48px);
		height: calc(100% + 48px);
		z-index: -1;
		pointer-events: none;
	}

	.fancy-smoked-tabs-tab {
		color: var(--sg-ink-62);
		transition: color 180ms cubic-bezier(0.2, 0, 0, 1); /* off-token: a label colour fade tuned to the lens spring, between fast and exit */
		-webkit-tap-highlight-color: transparent;
	}

	.fancy-smoked-tabs-tab:hover {
		color: var(--sg-ink-86);
	}

	.fancy-smoked-tabs-tab[aria-selected="true"] {
		color: var(--sg-ink);
	}

	.fancy-smoked-tabs-tab:disabled {
		cursor: default;
		color: var(--sg-ink-30);
	}

	.fancy-smoked-tabs-tab:focus-visible {
		outline: 2px solid var(--sg-ring);
		outline-offset: 3px;
	}

	/* CSS glass: on the server, before the first frame, and without WebGL2. */
	.fancy-smoked-tabs:not([data-glass="on"]) {
		background: linear-gradient(180deg, var(--sg-sheen-06), transparent 38%), var(--sg-surface-82);
		box-shadow:
			inset 0 1px 0 var(--sg-edge-top-16),
			inset 0 0 0 1px var(--sg-edge-14),
			0 8px 24px -8px var(--sg-shadow-45);
		-webkit-backdrop-filter: blur(12px) saturate(140%);
		backdrop-filter: blur(12px) saturate(140%);
	}

	.fancy-smoked-tabs:not([data-glass="on"]) .fancy-smoked-tabs-tab[aria-selected="true"] {
		background: var(--sg-line-10);
		box-shadow:
			inset 0 1px 0 var(--sg-edge-top-22),
			inset 0 0 0 1px var(--sg-edge-18);
	}

	.fancy-smoked-tabs:not([data-glass="on"]) .fancy-smoked-tabs-canvas {
		visibility: hidden;
	}

	@media (forced-colors: active) {
		.fancy-smoked-tabs-canvas {
			display: none;
		}

		.fancy-smoked-tabs,
		.fancy-smoked-tabs:not([data-glass="on"]) {
			background: Canvas;
			color: CanvasText;
			border: 1px solid CanvasText;
			box-shadow: none;
			backdrop-filter: none;
		}

		.fancy-smoked-tabs-tab,
		.fancy-smoked-tabs-tab:hover {
			color: CanvasText;
		}

		.fancy-smoked-tabs-tab[aria-selected="true"],
		.fancy-smoked-tabs:not([data-glass="on"]) .fancy-smoked-tabs-tab[aria-selected="true"] {
			background: Highlight;
			color: HighlightText;
			box-shadow: none;
		}

		.fancy-smoked-tabs-tab:disabled {
			color: GrayText;
		}
	}
</style>
