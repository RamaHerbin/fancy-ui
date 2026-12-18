<script lang="ts" module>
	import type { GlassTone } from "../_internals/glass/glass-engine.js";
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { GlassBackdrop } from "../_internals/glass/glass-engine.js";
	import type { SmokedAccordionType, SmokedAccordionValue } from "./smoked-accordion-core.js";
	import type { SmokedAccordionHeadingLevel } from "./types.js";

	export interface SmokedAccordionProps extends Omit<
		HTMLAttributes<HTMLDivElement>,
		"class" | "children"
	> {
		/** `"single"` keeps one item open at a time, `"multiple"` lets any number be. */
		type?: SmokedAccordionType;
		/**
		 * The open item, bindable: a string for `type="single"` (`""` when none is open), a
		 * string array for `type="multiple"`.
		 */
		value?: SmokedAccordionValue;
		/** Called with the new value each time an item opens or closes. */
		onValueChange?: (value: SmokedAccordionValue) => void;
		/** With `type="single"`, lets the open item close again. Ignored for `"multiple"`. */
		collapsible?: boolean;
		/** Disables every item. */
		disabled?: boolean;
		/** Level of the heading that wraps each trigger, 1 to 6. */
		headingLevel?: SmokedAccordionHeadingLevel;
		/** Press-light colour: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
		glow?: string;
		/**
		 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
		 * `"auto"`: picked from what is behind the glass, again when the theme changes.
		 */
		tone?: GlassTone;
		/**
		 * What the glass shows through: `"none"` (flat smoke), `"page"` (the live page behind
		 * it), an `<img>` or `<canvas>` on the page, a detached image/canvas/bitmap, or a provider.
		 */
		backdrop?: GlassBackdrop;
		/** Additional CSS classes. Set the tile corner radius here (`rounded-*`). */
		class?: string;
		/** The root element. */
		ref?: HTMLDivElement | null;
		/** The `SmokedAccordionItem`s. */
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import { isDev } from "../_internals/env.js";
	import { createReducedMotion } from "../_internals/motion/media-query.svelte.js";
	import {
		attachGlass,
		type GlassShape,
		type GlassShapeSpec,
		type GlassView,
	} from "../_internals/glass/glass-engine.js";
	import { createSpring, stepSpring, type GlassSpring } from "../_internals/glass/glass-spring.js";
	import {
		SMOKED_ACCORDION_DAMPING,
		SMOKED_ACCORDION_FREQUENCY,
		SMOKED_ACCORDION_MAX_TILES,
		SMOKED_ACCORDION_OVERSHOOT_HOLD,
		smokedAccordionCanClose,
		smokedAccordionIdPart,
		smokedAccordionMove,
		smokedAccordionOpen,
		smokedAccordionOvershoot,
		smokedAccordionShift,
		smokedAccordionStretch,
		smokedAccordionTiles,
		smokedAccordionToggle,
		smokedAccordionValueFor,
		type SmokedAccordionBox,
	} from "./smoked-accordion-core.js";
	import { SMOKED_ACCORDION_KEY, type SmokedAccordionContext } from "./types.js";

	let {
		type = "single",
		value = $bindable(),
		onValueChange,
		collapsible = false,
		disabled = false,
		headingLevel = 3,
		glow = "violet",
		tone = "auto",
		backdrop = "none",
		class: className = "",
		ref = $bindable(null),
		children,
		...rest
	}: SmokedAccordionProps = $props();

	// SSR-stable ids: trigger and region must agree before hydration.
	const uid = $props.id();

	const open = $derived(smokedAccordionOpen(type, value));

	interface Member {
		el: HTMLElement;
		disabled: () => boolean;
	}

	let members: Member[] = $state.raw([]);

	function domOrder(list: Member[]): Member[] {
		return [...list].sort((a, b) =>
			a.el === b.el
				? 0
				: a.el.compareDocumentPosition(b.el) & 4 /* DOCUMENT_POSITION_FOLLOWING */
					? -1
					: 1
		);
	}

	const ordered = $derived(domOrder(members));
	const glassMembers = $derived(ordered.slice(0, SMOKED_ACCORDION_MAX_TILES));
	const overflow = $derived(new Set(ordered.slice(SMOKED_ACCORDION_MAX_TILES).map((m) => m.el)));

	let warned = false;
	$effect(() => {
		if (isDev && !warned && overflow.size > 0) {
			warned = true;
			console.warn(
				`[SmokedAccordion] ${ordered.length} items: the glass holds ${SMOKED_ACCORDION_MAX_TILES}; the rest draw a CSS tile of their own.`
			);
		}
	});

	/** The enabled triggers of this accordion, in document order, read fresh. */
	function enabledTriggers(): HTMLButtonElement[] {
		if (!ref) return [];
		return Array.from(
			ref.querySelectorAll<HTMLButtonElement>("[data-smoked-accordion-trigger]:not(:disabled)")
		).filter((b) => b.closest("[data-smoked-accordion]") === ref);
	}

	function triggerOf(el: HTMLElement): HTMLElement | null {
		return el.querySelector<HTMLElement>("[data-smoked-accordion-trigger]");
	}

	const context: SmokedAccordionContext = {
		get type() {
			return type;
		},
		get headingLevel() {
			return headingLevel;
		},
		get disabled() {
			return disabled;
		},
		isOpen: (item) => open.includes(item),
		isLocked: (item) => open.includes(item) && !smokedAccordionCanClose(type, collapsible),
		// The only place `value` changes: a plain function, never an effect.
		toggle(item) {
			const next = smokedAccordionToggle(type, collapsible, open, item);
			if (next === null) return;
			const emitted = smokedAccordionValueFor(type, next);
			value = emitted;
			onValueChange?.(emitted);
		},
		reveal(item) {
			if (!open.includes(item)) context.toggle(item);
		},
		triggerId: (item) => `${uid}-trigger-${smokedAccordionIdPart(item)}`,
		contentId: (item) => `${uid}-content-${smokedAccordionIdPart(item)}`,
		navigate(origin, key) {
			const all = enabledTriggers();
			const to = smokedAccordionMove(all.length, all.indexOf(origin as HTMLButtonElement), key);
			if (to < 0) return false;
			all[to]?.focus();
			return true;
		},
		register(el, isDisabled) {
			const m: Member = { el, disabled: isDisabled };
			untrack(() => (members = [...members, m]));
			return () => untrack(() => (members = members.filter((x) => x !== m)));
		},
		isOverflow: (el) => !!el && overflow.has(el),
	};
	setContext(SMOKED_ACCORDION_KEY, context);

	// ---- motion -----------------------------------------------------------------
	//
	// The layout is the browser's: an item opens or closes at once in the DOM.
	// What moves is what the eye follows. Each item's content slides from where
	// it was to where it now is (a transform on the item, never on the host),
	// and its glass tile moves with the same spring, so text and glass stay
	// together. An opening tile reaches a little past its height, then settles.

	let canvas: HTMLCanvasElement;
	let view: GlassView | null = $state.raw(null);
	const shapes = new Map<HTMLElement, GlassShape>();
	/** Layout top of each item at the last pass (offsetTop: transforms never feed back). */
	const tops = new Map<HTMLElement, number>();
	const slides = new Map<HTMLElement, GlassSpring>();
	const tileHeights = new Map<HTMLElement, number>();
	const wasOpen = new Map<HTMLElement, boolean>();
	const holds = new Map<HTMLElement, ReturnType<typeof setTimeout>>();
	let radius = 0;
	let frame = 0;
	let last = 0;

	const reduced = createReducedMotion();
	$effect(() => reduced.start());

	function readRadius() {
		if (ref) radius = parseFloat(getComputedStyle(ref).borderTopLeftRadius) || 0;
	}

	function boxOf(el: HTMLElement): SmokedAccordionBox {
		return { x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight };
	}

	function writeSlide(el: HTMLElement, sp: GlassSpring) {
		const y = sp.value;
		el.style.transform = Math.abs(y) < 0.05 ? "" : `translate3d(0, ${y.toFixed(2)}px, 0)`;
	}

	function step(now: number) {
		frame = 0;
		const dt = last ? (now - last) / 1000 : 1 / 60;
		last = now;
		let moving = false;
		for (const [el, sp] of slides) {
			if (stepSpring(sp, dt)) moving = true;
			writeSlide(el, sp);
		}
		if (moving) frame = requestAnimationFrame(step);
		else last = 0;
	}

	function startSlides() {
		if (frame || typeof requestAnimationFrame === "undefined") return;
		frame = requestAnimationFrame(step);
	}

	function stopSlides() {
		if (frame) cancelAnimationFrame(frame);
		frame = 0;
		last = 0;
	}

	/** Tiles of the glass members, host-local CSS px, with the joints pushed under. */
	function tiles(list: HTMLElement[]): SmokedAccordionBox[] {
		const boxes = list.map(boxOf);
		const overlap = Math.min(radius, ...boxes.map((b) => Math.min(b.width, b.height) / 2));
		return smokedAccordionTiles(
			boxes,
			list.map((el) => el.dataset.state === "open"),
			overlap
		);
	}

	/**
	 * Measure the items and move content and glass to the new layout. `animate`
	 * slides from where things were; otherwise (first pass, reduced motion)
	 * everything lands at once.
	 */
	function layout(animate: boolean) {
		if (!ref) return;
		readRadius();
		const list = ordered.map((m) => m.el);
		const moving = animate && !reduced.current;

		const boxes = list.map(boxOf);
		const before = list.map((el) => {
			const top = tops.get(el);
			return top === undefined ? undefined : top + (slides.get(el)?.value ?? 0);
		});
		const shift = smokedAccordionShift(
			before,
			boxes.map((b) => b.y)
		);
		list.forEach((el, i) => {
			let sp = slides.get(el);
			if (!sp) {
				sp = createSpring(0, SMOKED_ACCORDION_FREQUENCY, SMOKED_ACCORDION_DAMPING);
				slides.set(el, sp);
			}
			sp.value = moving ? shift[i]! : 0;
			if (!moving) sp.velocity = 0;
			sp.target = 0;
			tops.set(el, boxes[i]!.y);
			writeSlide(el, sp);
		});
		if (moving) startSlides();

		if (!view) return;
		const glass = list.slice(0, SMOKED_ACCORDION_MAX_TILES);
		const rects = tiles(glass);
		glass.forEach((el, i) => {
			const shape = shapes.get(el);
			const rect = rects[i]!;
			const isOpen = el.dataset.state === "open";
			const opened = isOpen && wasOpen.get(el) === false;
			const fromHeight = tileHeights.get(el);
			wasOpen.set(el, isOpen);
			tileHeights.set(el, rect.height);
			if (!shape) return;
			const reach =
				moving && opened && fromHeight !== undefined
					? smokedAccordionOvershoot(fromHeight, rect.height)
					: 0;
			clearTimeout(holds.get(el));
			holds.delete(el);
			if (reach > 0) {
				shape.update({ rect: smokedAccordionStretch(rect, reach) });
				holds.set(
					el,
					setTimeout(() => {
						holds.delete(el);
						shape.update({ rect });
					}, SMOKED_ACCORDION_OVERSHOOT_HOLD)
				);
			} else {
				shape.update({ rect });
			}
		});
	}

	function forget(el: HTMLElement) {
		tops.delete(el);
		slides.delete(el);
		tileHeights.delete(el);
		wasOpen.delete(el);
		clearTimeout(holds.get(el));
		holds.delete(el);
		el.style.transform = "";
	}

	// One view per mount; the members' shapes are kept by the effect below.
	$effect(() => {
		const host = ref;
		if (!host || !canvas) return;
		// Joined tiles overlap past their corners, so a hard union draws the
		// slab with no swell at a joint.
		const v = untrack(() =>
			attachGlass({ tone, host, canvas, backdrop, union: 0, reducedMotion: reduced.current })
		);
		if (!v) return;
		view = v;
		return () => {
			for (const t of holds.values()) clearTimeout(t);
			holds.clear();
			shapes.clear();
			view = null;
			v.detach();
		};
	});

	// One body shape per glass member, listening on its trigger.
	$effect(() => {
		const v = view;
		if (!v) return;
		const list = glassMembers;
		const tint = glow;
		const off = list.map((m) => m.disabled());
		void className;
		untrack(() => {
			readRadius();
			const keep = new Set(list.map((m) => m.el));
			for (const [el, s] of shapes) {
				if (!keep.has(el)) {
					s.remove();
					shapes.delete(el);
				}
			}
			const rects = tiles(list.map((m) => m.el));
			list.forEach((m, i) => {
				const spec: GlassShapeSpec = {
					kind: "body",
					radius,
					glow: tint,
					press: !off[i],
					// No swell: one tile swelling inside a joined slab would step out of it.
					swell: false,
					layoutFrequency: SMOKED_ACCORDION_FREQUENCY,
					layoutDamping: SMOKED_ACCORDION_DAMPING,
				};
				const s = shapes.get(m.el);
				if (s) s.update(spec);
				else shapes.set(m.el, v.addShape(triggerOf(m.el), { ...spec, rect: rects[i] }));
			});
			layout(false);
		});
	});

	// Opening or closing an item: the DOM has already changed, slide to it.
	$effect(() => {
		void open;
		void ordered;
		untrack(() => {
			for (const el of tops.keys()) if (!ordered.some((m) => m.el === el)) forget(el);
			layout(true);
		});
	});

	// Content that reflows (a font, a width change, text that changes) moves
	// everything below it: follow, with the same slide.
	$effect(() => {
		const host = ref;
		if (!host || typeof ResizeObserver === "undefined") return;
		const list = ordered;
		const ro = new ResizeObserver(() => layout(true));
		ro.observe(host);
		for (const m of list) ro.observe(m.el);
		return () => ro.disconnect();
	});

	$effect(() => {
		view?.update({ tone, backdrop, reducedMotion: reduced.current });
	});

	$effect(() => {
		if (reduced.current) untrack(() => layout(false));
	});

	$effect(() => () => {
		stopSlides();
		for (const el of [...tops.keys()]) forget(el);
	});
</script>

<div
	bind:this={ref}
	{...rest}
	class={cn(
		"fancy-smoked-accordion relative isolate flex w-full flex-col rounded-[18px]",
		className
	)}
	data-smoked-accordion=""
	data-glass-host=""
	data-glass-tone={tone === "auto" ? undefined : tone}
	data-disabled={disabled ? "" : undefined}
>
	<canvas
		bind:this={canvas}
		class="fancy-smoked-accordion-canvas"
		aria-hidden="true"
		data-glass-canvas=""
	></canvas>
	{@render children?.()}
</div>

<style>
	/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
	   sets its color-scheme, so they follow the tone the engine resolved; before
	   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
	.fancy-smoked-accordion {
		--sg-edge-14: light-dark(rgb(23 23 28 / 0.12), rgb(242 241 236 / 0.14));
		--sg-edge-top-12: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.12));
		--sg-edge-top-18: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.18));
		--sg-ink: light-dark(#17171c, #f2f1ec);
		--sg-line-08: light-dark(rgb(23 23 28 / 0.08), rgb(242 241 236 / 0.08));
		--sg-shadow-50: light-dark(rgb(22 24 36 / 0.16), rgb(0 0 0 / 0.5));
		--sg-sheen-05: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.05));
		--sg-surface-84: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.84));
	}

	[data-glass-host][data-glass-tone="night"] {
		color-scheme: dark;
	}

	[data-glass-host][data-glass-tone="day"] {
		color-scheme: light;
	}

	.fancy-smoked-accordion {
		color: var(--sg-ink);
	}

	/* The engine draws into a canvas larger than the host by the shadow bleed
	   (24 px each side, GLASS_PAD), behind the items. */
	.fancy-smoked-accordion-canvas {
		position: absolute;
		inset: -24px;
		width: calc(100% + 48px);
		height: calc(100% + 48px);
		z-index: -1;
		pointer-events: none;
	}

	/* Tiles take the host's radius; the open one parts from the slab with a
	   gap of SMOKED_ACCORDION_GAP (10 px) on each side. */
	.fancy-smoked-accordion > :global([data-smoked-accordion-item]) {
		border-radius: inherit;
	}

	.fancy-smoked-accordion > :global([data-smoked-accordion-item][data-state="open"]) {
		margin-block: 10px;
	}

	.fancy-smoked-accordion > :global([data-smoked-accordion-item][data-state="open"]:first-of-type) {
		margin-top: 0;
	}

	.fancy-smoked-accordion > :global([data-smoked-accordion-item][data-state="open"]:last-of-type) {
		margin-bottom: 0;
	}

	/* A hairline where two closed tiles join: the glass itself has no seam.
	   ::before sits inside the parentheses: written after them, the line break
	   before ")" compiles to a descendant combinator and the rule lands on every
	   positioned element inside the item instead of on the item. */
	.fancy-smoked-accordion
		> :global(
			[data-smoked-accordion-item][data-state="closed"]
				+ [data-smoked-accordion-item][data-state="closed"]::before
		) {
		content: "";
		position: absolute;
		top: 0;
		inset-inline: 20px;
		height: 1px;
		background: var(--sg-line-08);
		pointer-events: none;
	}

	/* CSS glass: on the server, before the first frame, and without WebGL2.
	   Each run of closed items is one slab; an open item is a tile of its own. */
	.fancy-smoked-accordion:not([data-glass="on"]) > :global([data-smoked-accordion-item]),
	.fancy-smoked-accordion > :global([data-smoked-accordion-item][data-glass-overflow]) {
		background: linear-gradient(180deg, var(--sg-sheen-05), transparent 40%), var(--sg-surface-84);
		box-shadow:
			inset 0 1px 0 var(--sg-edge-top-12),
			inset 0 0 0 1px var(--sg-edge-top-12);
		-webkit-backdrop-filter: blur(12px) saturate(140%);
		backdrop-filter: blur(12px) saturate(140%);
	}

	.fancy-smoked-accordion:not([data-glass="on"])
		> :global(
			[data-smoked-accordion-item][data-state="closed"]:has(
					+ [data-smoked-accordion-item][data-state="closed"]
				)
		) {
		border-end-start-radius: 0;
		border-end-end-radius: 0;
	}

	.fancy-smoked-accordion:not([data-glass="on"])
		> :global(
			[data-smoked-accordion-item][data-state="closed"]
				+ [data-smoked-accordion-item][data-state="closed"]
		) {
		border-start-start-radius: 0;
		border-start-end-radius: 0;
	}

	.fancy-smoked-accordion:not([data-glass="on"])
		> :global([data-smoked-accordion-item][data-state="open"]) {
		box-shadow:
			inset 0 1px 0 var(--sg-edge-top-18),
			inset 0 0 0 1px var(--sg-edge-14),
			0 10px 28px -10px var(--sg-shadow-50);
	}

	.fancy-smoked-accordion:not([data-glass="on"]) .fancy-smoked-accordion-canvas {
		visibility: hidden;
	}

	@media (forced-colors: active) {
		.fancy-smoked-accordion-canvas {
			display: none;
		}

		.fancy-smoked-accordion > :global([data-smoked-accordion-item]),
		.fancy-smoked-accordion:not([data-glass="on"]) > :global([data-smoked-accordion-item]) {
			background: Canvas;
			color: CanvasText;
			border: 1px solid CanvasText;
			box-shadow: none;
			backdrop-filter: none;
		}
	}
</style>
