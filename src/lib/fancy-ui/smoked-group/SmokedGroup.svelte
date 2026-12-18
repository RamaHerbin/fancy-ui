<script lang="ts" module>
	import type { GlassTone } from "../_internals/glass/glass-engine.js";
	import type { GlassBackdrop } from "../_internals/glass/glass-engine.js";
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { SmokedGroupOrientation } from "./smoked-group-core.js";
	import type { SmokedGroupSize } from "./types.js";

	export interface SmokedGroupProps extends Omit<
		HTMLAttributes<HTMLDivElement>,
		"class" | "role" | "aria-label"
	> {
		/** Stacking axis of the members. */
		orientation?: SmokedGroupOrientation;
		/** Accessible name of the group, exposed as `aria-label`. */
		label?: string;
		/**
		 * Toolbar semantics: `role="toolbar"`, one tab stop, arrow keys move between
		 * the enabled items (Home / End jump to the ends). Off by default: every item
		 * is its own tab stop, as in a plain button group.
		 */
		toolbar?: boolean;
		/** Height, padding and type size of every item. */
		size?: SmokedGroupSize;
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
		/** Additional CSS classes. Set the corner radius here (`rounded-*`). */
		class?: string;
		/** The root element. */
		ref?: HTMLDivElement | null;
		/** The `SmokedGroupItem`s. */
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
		type GlassView,
	} from "../_internals/glass/glass-engine.js";
	import {
		memberRects,
		rovingIndex,
		SMOKED_GROUP_MAX_MEMBERS,
		SMOKED_GROUP_TRAVEL_HOLD,
		travelPlan,
		visualOrder,
		type SmokedGroupRect,
	} from "./smoked-group-core.js";
	import { SMOKED_GROUP_KEY, type SmokedGroupContext } from "./types.js";

	let {
		orientation = "horizontal",
		label,
		toolbar = false,
		size = "md",
		glow = "violet",
		tone = "auto",
		backdrop = "none",
		class: className = "",
		ref = $bindable(null),
		children,
		onkeydown,
		...rest
	}: SmokedGroupProps = $props();

	interface Member {
		el: HTMLElement;
		disabled: () => boolean;
	}

	let canvas: HTMLCanvasElement;
	let inner: HTMLDivElement;
	let view: GlassView | null = $state.raw(null);
	let members: Member[] = $state.raw([]);
	let active: HTMLElement | null = $state.raw(null);

	const reduced = createReducedMotion();
	$effect(() => reduced.start());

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
	const glassMembers = $derived(ordered.slice(0, SMOKED_GROUP_MAX_MEMBERS));
	const overflow = $derived(new Set(ordered.slice(SMOKED_GROUP_MAX_MEMBERS).map((m) => m.el)));
	const tabStop = $derived.by(() => {
		if (!toolbar) return null;
		const enabled = ordered.filter((m) => !m.disabled());
		if (active && enabled.some((m) => m.el === active)) return active;
		return enabled[0]?.el ?? null;
	});

	let warned = false;
	$effect(() => {
		if (isDev && !warned && overflow.size > 0) {
			warned = true;
			console.warn(
				`[SmokedGroup] ${ordered.length} items: the glass holds ${SMOKED_GROUP_MAX_MEMBERS}; the rest draw a CSS glass of their own.`
			);
		}
	});

	const context: SmokedGroupContext = {
		get orientation() {
			return orientation;
		},
		get size() {
			return size;
		},
		get toolbar() {
			return toolbar;
		},
		register(el, disabled) {
			const m: Member = { el, disabled };
			untrack(() => (members = [...members, m]));
			return () => untrack(() => (members = members.filter((x) => x !== m)));
		},
		// Before any item registers (server render, first client render) every
		// item is a tab stop, so the toolbar is never unreachable.
		isTabStop: (el) => tabStop === null || tabStop === el,
		isOverflow: (el) => overflow.has(el),
		focused(el) {
			active = el;
		},
	};
	setContext(SMOKED_GROUP_KEY, context);

	// ---- glass -----------------------------------------------------------------

	// Shapes of the members that are in the glass, keyed by element.
	const shapes = new Map<HTMLElement, GlassShape>();
	let radius = 0;
	let timers: ReturnType<typeof setTimeout>[] = [];

	/** Member boxes in host-local CSS px, from layout offsets (immune to the swell transform). */
	function boxes(list: Member[]): SmokedGroupRect[] {
		return list.map(({ el }) => ({
			x: el.offsetLeft + inner.offsetLeft,
			y: el.offsetTop + inner.offsetTop,
			width: el.offsetWidth,
			height: el.offsetHeight,
		}));
	}

	/**
	 * The glass members and their boxes in visual order along the axis. DOM
	 * order is not visual order in a right-to-left row, under CSS `order`, or
	 * after a keyed reorder.
	 */
	function placed() {
		const pool = glassMembers;
		const all = boxes(pool);
		const order = visualOrder(all, orientation);
		return { list: order.map((i) => pool[i]!), raw: order.map((i) => all[i]!) };
	}

	/** The corner radius comes from the host's CSS, which follows `orientation` and `class`. */
	function readRadius() {
		if (ref) radius = parseFloat(getComputedStyle(ref).borderTopLeftRadius) || 0;
	}

	function layout() {
		readRadius();
		const { list, raw } = placed();
		// The overlap covers the corner radius the shader will actually draw.
		const overlap = Math.min(radius, ...raw.map((b) => Math.min(b.width, b.height) / 2));
		const rects = memberRects(raw, orientation, overlap);
		list.forEach((m, i) => shapes.get(m.el)?.update({ rect: rects[i], radius }));
	}

	function clearTimers() {
		for (const t of timers) clearTimeout(t);
		timers = [];
	}

	/** Relay the press light from member `from` across the others. */
	function travel(
		from: HTMLElement,
		clientX: number | undefined = undefined,
		clientY: number | undefined = undefined
	) {
		if (reduced.current || !ref) return;
		const { list, raw } = placed();
		const index = list.findIndex((m) => m.el === from);
		if (index < 0 || list[index]!.disabled()) return;
		const hr = ref.getBoundingClientRect();
		const b = raw[index]!;
		const x = clientX === undefined ? b.x + b.width / 2 : clientX - hr.left;
		const y = clientY === undefined ? b.y + b.height / 2 : clientY - hr.top;
		clearTimers();
		for (const relay of travelPlan(raw, index, x, y, orientation)) {
			const s = shapes.get(list[relay.index]!.el);
			if (!s) continue;
			timers.push(
				setTimeout(() => {
					// A disabled member never lights by itself, but light passing
					// through the body still crosses it.
					s.update({ press: true });
					s.press(hr.left + relay.x, hr.top + relay.y);
					s.update({ press: !list[relay.index]!.disabled() });
					timers.push(setTimeout(() => s.release(), SMOKED_GROUP_TRAVEL_HOLD));
				}, relay.delay)
			);
		}
	}

	$effect(() => {
		const host = ref;
		if (!host || !canvas || !inner) return;
		// Members overlap past their corners (memberRects), so a hard union
		// joins them into one slab with straight joints and no swell at a seam.
		const v = untrack(() =>
			attachGlass({ tone, host, canvas, inner, backdrop, union: 0, reducedMotion: reduced.current })
		);
		if (!v) return;
		readRadius();

		const hoverAll = (on: boolean) => {
			for (const s of shapes.values()) s.hover(on);
		};
		const onOver = () => hoverAll(true);
		const onLeave = () => hoverAll(false);
		const memberOf = (t: EventTarget | null) =>
			t instanceof Element
				? glassMembers.find((m) => m.el === t.closest("[data-smoked-group-item]"))
				: undefined;
		const onDown = (e: PointerEvent) => {
			const m = memberOf(e.target);
			if (m) travel(m.el, e.clientX, e.clientY);
		};
		const onKey = (e: KeyboardEvent) => {
			if ((e.key !== " " && e.key !== "Enter") || e.repeat) return;
			const m = glassMembers.find((x) => x.el === e.target);
			if (m) travel(m.el);
		};
		host.addEventListener("pointerover", onOver);
		host.addEventListener("pointerleave", onLeave);
		host.addEventListener("pointerdown", onDown);
		host.addEventListener("keydown", onKey);

		const resize =
			typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => layout()) : null;
		resize?.observe(host);

		view = v;
		return () => {
			host.removeEventListener("pointerover", onOver);
			host.removeEventListener("pointerleave", onLeave);
			host.removeEventListener("pointerdown", onDown);
			host.removeEventListener("keydown", onKey);
			resize?.disconnect();
			clearTimers();
			shapes.clear();
			view = null;
			v.detach();
		};
	});

	// Keep one shape per glass member: add the new ones, drop the gone ones.
	$effect(() => {
		const v = view;
		if (!v) return;
		const list = glassMembers;
		const tint = glow;
		const disabled = list.map((m) => m.disabled());
		// Orientation and class change the corner radius and the joints.
		void orientation;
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
			list.forEach((m, i) => {
				const spec = { kind: "body" as const, radius, glow: tint, press: !disabled[i] };
				const s = shapes.get(m.el);
				if (s) s.update(spec);
				else shapes.set(m.el, v.addShape(m.el, spec));
			});
			layout();
		});
	});

	// Members resize on their own (a label that changes): follow them.
	$effect(() => {
		if (!view || typeof ResizeObserver === "undefined") return;
		const list = glassMembers;
		const ro = new ResizeObserver(() => layout());
		for (const m of list) ro.observe(m.el);
		return () => ro.disconnect();
	});

	// A keyed reorder moves the items without re-registering them: lay out again.
	$effect(() => {
		if (!view || !inner || typeof MutationObserver === "undefined") return;
		const mo = new MutationObserver(() => layout());
		mo.observe(inner, { childList: true });
		return () => mo.disconnect();
	});

	$effect(() => {
		view?.update({ tone, backdrop, reducedMotion: reduced.current });
	});

	// ---- toolbar keys ------------------------------------------------------------

	function handleKeydown(event: KeyboardEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		if (toolbar && ref) {
			const items = Array.from(
				ref.querySelectorAll<HTMLElement>("[data-smoked-group-item]:not(:disabled)")
			);
			const current = items.indexOf(event.target as HTMLElement);
			const rtl = getComputedStyle(ref).direction === "rtl";
			const next = rovingIndex(event.key, current, items.length, orientation, rtl);
			if (next !== null) {
				event.preventDefault();
				const el = items[next]!;
				active = el;
				el.focus();
			}
		}
		(onkeydown as ((e: typeof event) => void) | null | undefined)?.(event);
	}
</script>

<!-- svelte-ignore a11y_interactive_supports_focus -->
<div
	bind:this={ref}
	{...rest}
	class={cn(
		"fancy-smoked-group relative isolate inline-flex",
		orientation === "vertical" ? "rounded-[22px]" : "rounded-full",
		className
	)}
	role={toolbar ? "toolbar" : "group"}
	aria-label={label}
	aria-orientation={toolbar ? orientation : undefined}
	data-orientation={orientation}
	data-size={size}
	data-glass-host=""
	data-glass-tone={tone === "auto" ? undefined : tone}
	onkeydown={handleKeydown}
>
	<canvas
		bind:this={canvas}
		class="fancy-smoked-group-canvas"
		aria-hidden="true"
		data-glass-canvas=""
	></canvas>
	<div
		bind:this={inner}
		class={cn(
			"fancy-smoked-group-inner relative flex flex-1 rounded-[inherit]",
			orientation === "vertical" ? "flex-col" : "flex-row"
		)}
	>
		{@render children?.()}
	</div>
</div>

<style>
	/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
	   sets its color-scheme, so they follow the tone the engine resolved; before
	   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
	.fancy-smoked-group {
		--sg-edge-16: light-dark(rgb(23 23 28 / 0.14), rgb(242 241 236 / 0.16));
		--sg-edge-top-20: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.2));
		--sg-ink: light-dark(#17171c, #f2f1ec);
		--sg-line-14: light-dark(rgb(23 23 28 / 0.14), rgb(242 241 236 / 0.14));
		--sg-shadow-50: light-dark(rgb(22 24 36 / 0.16), rgb(0 0 0 / 0.5));
		--sg-sheen-07: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.07));
		--sg-surface-84: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.84));
	}

	[data-glass-host][data-glass-tone="night"] {
		color-scheme: dark;
	}

	[data-glass-host][data-glass-tone="day"] {
		color-scheme: light;
	}

	.fancy-smoked-group {
		color: var(--sg-ink);
	}

	.fancy-smoked-group-canvas {
		position: absolute;
		inset: -24px;
		width: calc(100% + 48px);
		height: calc(100% + 48px);
		z-index: -1;
		pointer-events: none;
	}

	.fancy-smoked-group-inner {
		transform-origin: center;
	}

	/* A hairline at each joint. Drawn by the group: only the group knows the
	   items are neighbours. */
	.fancy-smoked-group-inner > :global([data-smoked-group-item] + [data-smoked-group-item])::before {
		content: "";
		position: absolute;
		background: var(--sg-line-14);
		pointer-events: none;
	}

	.fancy-smoked-group[data-orientation="horizontal"]
		.fancy-smoked-group-inner
		> :global([data-smoked-group-item] + [data-smoked-group-item])::before {
		inset-inline-start: 0;
		top: 30%;
		bottom: 30%;
		width: 1px;
	}

	.fancy-smoked-group[data-orientation="vertical"]
		.fancy-smoked-group-inner
		> :global([data-smoked-group-item] + [data-smoked-group-item])::before {
		top: 0;
		left: 22%;
		right: 22%;
		height: 1px;
	}

	/* CSS glass: on the server, before the first frame, and without WebGL2. */
	.fancy-smoked-group:not([data-glass="on"]) {
		background: linear-gradient(180deg, var(--sg-sheen-07), transparent 45%), var(--sg-surface-84);
		box-shadow:
			inset 0 1px 0 var(--sg-edge-top-20),
			inset 0 0 0 1px var(--sg-edge-16),
			0 8px 20px -8px var(--sg-shadow-50);
		-webkit-backdrop-filter: blur(12px) saturate(140%);
		backdrop-filter: blur(12px) saturate(140%);
	}

	.fancy-smoked-group:not([data-glass="on"]) .fancy-smoked-group-canvas {
		visibility: hidden;
	}

	@media (forced-colors: active) {
		.fancy-smoked-group-canvas {
			display: none;
		}

		.fancy-smoked-group,
		.fancy-smoked-group:not([data-glass="on"]) {
			background: Canvas;
			border: 1px solid CanvasText;
			box-shadow: none;
			backdrop-filter: none;
		}
	}
</style>
