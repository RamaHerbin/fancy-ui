<script lang="ts" module>
	import type { GlassTone } from "../_internals/glass/glass-engine.js";
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { GlassBackdrop } from "../_internals/glass/glass-engine.js";
	import type { SmokedPopoverAlign, SmokedPopoverSide } from "./smoked-popover-core.js";

	export type { SmokedPopoverAlign, SmokedPopoverSide };

	export interface SmokedPopoverOwnProps {
		/** Whether the panel is open. Bindable. */
		open?: boolean;
		/** Called with the new value whenever the panel opens or closes, however it happened. */
		onOpenChange?: (open: boolean) => void;
		/** Side of the trigger the panel opens on. Flips when only the opposite side has room. */
		side?: SmokedPopoverSide;
		/** Alignment along the trigger's cross axis. Changes when the panel would leave the viewport. */
		align?: SmokedPopoverAlign;
		/** Gap between the trigger and the panel, CSS px. The glass neck crosses it. */
		offset?: number;
		/** Whether Escape and a press outside close the panel. */
		dismissible?: boolean;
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
		/** A `SmokedPopoverTrigger` and a `SmokedPopoverContent`. */
		children?: Snippet;
		/** Additional CSS classes on the root (raise its `z-index` here if a later sibling paints over the panel). */
		class?: string;
		/** Bindable root element. */
		ref?: HTMLDivElement | null;
	}

	/** Own props plus native `<div>` attributes for the root. */
	export type SmokedPopoverProps = SmokedPopoverOwnProps &
		Omit<HTMLAttributes<HTMLDivElement>, keyof SmokedPopoverOwnProps>;
</script>

<script lang="ts">
	import { onDestroy, setContext, untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import { createReducedMotion } from "../_internals/motion/media-query.svelte.js";
	import {
		attachGlass,
		type GlassShape,
		type GlassShapeSpec,
		type GlassView,
	} from "../_internals/glass/glass-engine.js";
	import {
		SMOKED_POPOVER_NECK_DAMPING,
		SMOKED_POPOVER_NECK_FREQUENCY,
		SMOKED_POPOVER_POUR_DAMPING,
		SMOKED_POPOVER_POUR_FREQUENCY,
		SMOKED_POPOVER_NECK_RETRACT_DAMPING,
		SMOKED_POPOVER_NECK_RETRACT_FREQUENCY,
		SMOKED_POPOVER_RETRACT_DAMPING,
		SMOKED_POPOVER_RETRACT_FREQUENCY,
		SMOKED_POPOVER_RETRACT_MS,
		smokedPopoverLayout,
		smokedPopoverPlace,
		smokedPopoverUnion,
		type SmokedPopoverBox,
		type SmokedPopoverPlacement,
		type SmokedPopoverSize,
	} from "./smoked-popover-core.js";
	import { SMOKED_POPOVER_KEY, type SmokedPopoverContext } from "./types.js";

	let {
		open = $bindable(false),
		onOpenChange,
		side = "bottom",
		align = "center",
		offset = 8,
		dismissible = true,
		glow = "violet",
		tone = "auto",
		backdrop = "none",
		children,
		class: className = "",
		ref = $bindable(null),
		style: consumerStyle,
		...rest
	}: SmokedPopoverProps = $props();

	/** Corner radius of the panel glass, CSS px (the panel element uses the same). */
	const PANEL_RADIUS = 18;

	const uid = $props.id();
	const contentId = `${uid}-content`;
	const triggerId = `${uid}-trigger`;

	let host: HTMLDivElement;
	let canvas: HTMLCanvasElement;
	let triggerEl: HTMLElement | null = $state(null);
	let panelEl: HTMLElement | null = $state(null);
	let view: GlassView | null = $state.raw(null);
	let triggerShape: GlassShape | null = null;
	let triggerShapeAt = "";
	let panelShape: GlassShape | null = null;
	let neckShape: GlassShape | null = null;

	const reduced = createReducedMotion();
	$effect(() => reduced.start());

	// ---- open state ------------------------------------------------------------

	function setOpen(next: boolean): void {
		if (open === next) return;
		open = next;
		onOpenChange?.(next);
	}

	// The panel stays mounted while the glass retracts, then leaves.
	let mounted = $state(false);
	let retractTimer: ReturnType<typeof setTimeout> | undefined;
	// Viewport rect of the trigger when this opening started, and the sizes the
	// layout is computed from.
	let triggerRect: SmokedPopoverBox | null = null;
	let triggerSize = $state.raw<SmokedPopoverSize | null>(null);
	let panelSize = $state.raw<SmokedPopoverSize | null>(null);
	let placement = $state.raw<SmokedPopoverPlacement | null>(null);

	function measure(el: Element): SmokedPopoverBox {
		const r = el.getBoundingClientRect();
		return { x: r.left, y: r.top, width: r.width, height: r.height };
	}

	$effect(() => {
		if (open) {
			untrack(() => {
				clearTimeout(retractTimer);
				if (!mounted) {
					triggerRect = triggerEl ? measure(triggerEl) : null;
					if (triggerRect) triggerSize = { width: triggerRect.width, height: triggerRect.height };
					placement = null;
					mounted = true;
				}
			});
		} else if (untrack(() => mounted)) {
			untrack(() => {
				returnFocus();
				clearTimeout(retractTimer);
				const ms = view && !reduced.current ? SMOKED_POPOVER_RETRACT_MS : 0;
				if (ms === 0) unmount();
				else retractTimer = setTimeout(unmount, ms);
			});
		}
	});

	function unmount(): void {
		mounted = false;
		placement = null;
		panelSize = null;
	}

	// Focus goes back to the trigger when it was inside the panel (or was
	// dropped to the page as the panel went inert), never away from a
	// control the user moved to elsewhere.
	function returnFocus(): void {
		const doc = triggerEl?.ownerDocument;
		if (!doc || !triggerEl?.isConnected) return;
		const active = doc.activeElement;
		if (!active || active === doc.body || active === triggerEl || panelEl?.contains(active)) {
			triggerEl.focus();
		}
	}

	onDestroy(() => clearTimeout(retractTimer));

	// ---- measuring and placing ---------------------------------------------------

	// The trigger's size, kept current while closed (it is in the flow then).
	$effect(() => {
		const el = triggerEl;
		if (!el) return;
		const read = () => {
			if (untrack(() => mounted)) return;
			const r = measure(el);
			const prev = untrack(() => triggerSize);
			if (!prev || prev.width !== r.width || prev.height !== r.height)
				triggerSize = { width: r.width, height: r.height };
		};
		read();
		if (typeof ResizeObserver === "undefined") return;
		const ro = new ResizeObserver(read);
		ro.observe(el);
		return () => ro.disconnect();
	});

	// The panel's size, and the placement chosen once per opening from it.
	$effect(() => {
		const el = panelEl;
		if (!el || !mounted) return;
		const read = () => {
			const r = measure(el);
			const prev = untrack(() => panelSize);
			if (!prev || prev.width !== r.width || prev.height !== r.height)
				panelSize = { width: r.width, height: r.height };
		};
		read();
		if (typeof ResizeObserver === "undefined") return;
		const ro = new ResizeObserver(read);
		ro.observe(el);
		return () => ro.disconnect();
	});

	$effect(() => {
		const size = panelSize;
		const t = triggerRect;
		const s = side;
		const a = align;
		const o = offset;
		if (!size || !t) return;
		untrack(() => {
			const win = triggerEl?.ownerDocument.defaultView;
			const next = smokedPopoverPlace({
				trigger: t,
				panel: size,
				// The side and alignment are chosen once per opening; later size
				// changes keep them and only re-fit the cross position.
				side: placement?.side ?? s,
				align: placement?.align ?? a,
				offset: o,
				viewport: win
					? { width: win.innerWidth, height: win.innerHeight }
					: { width: Infinity, height: Infinity },
			});
			if (
				!placement ||
				placement.side !== next.side ||
				placement.align !== next.align ||
				placement.cross !== next.cross
			)
				placement = next;
		});
	});

	const layout = $derived(
		mounted && placement && panelSize && triggerSize
			? smokedPopoverLayout({
					trigger: triggerSize,
					panel: panelSize,
					side: placement.side,
					cross: placement.cross,
					offset,
					open,
				})
			: null
	);

	const rootStyle = $derived.by(() => {
		const parts: string[] = [];
		if (typeof consumerStyle === "string" && consumerStyle) parts.push(consumerStyle);
		if (mounted && triggerSize) {
			parts.push(`width:${triggerSize.width}px`, `height:${triggerSize.height}px`);
		}
		if (layout) {
			const h = layout.host;
			parts.push(
				`--fancy-smoked-popover-x:${h.x}px`,
				`--fancy-smoked-popover-y:${h.y}px`,
				`--fancy-smoked-popover-w:${h.width}px`,
				`--fancy-smoked-popover-h:${h.height}px`
			);
		}
		return parts.join(";") || undefined;
	});

	// ---- glass -----------------------------------------------------------------

	$effect(() => {
		const h = host;
		if (!h || !canvas) return;
		const v = untrack(() =>
			attachGlass({
				tone,
				host: h,
				canvas,
				backdrop,
				reducedMotion: reduced.current,
				union: smokedPopoverUnion(offset),
			})
		);
		if (!v) return;
		view = v;
		return () => {
			view = null;
			triggerShape = panelShape = neckShape = null;
			triggerShapeAt = "";
			v.detach();
		};
	});

	$effect(() => {
		view?.update({
			tone,
			backdrop,
			reducedMotion: reduced.current,
			union: smokedPopoverUnion(offset),
		});
	});

	// Trigger, neck and panel: three bodies; the union rounds the neck into both ends.
	$effect(() => {
		const v = view;
		const el = triggerEl;
		const size = triggerSize;
		const l = layout;
		const panel = panelEl;
		const g = glow;
		if (!v || !el) return;
		untrack(() => {
			const rect = l?.trigger ?? (size ? { x: 0, y: 0, ...size } : undefined);
			const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
			const spec: GlassShapeSpec = {
				kind: "body",
				rect,
				radius,
				glow: g,
				swell: true,
				press: true,
			};
			// The trigger never moves on screen, but it moves inside the host when
			// the panel opens above or before it: re-add it there, never animate it.
			const at = rect ? `${rect.x},${rect.y}` : "";
			if (triggerShape && triggerShapeAt !== at) {
				triggerShape.remove();
				triggerShape = null;
			}
			if (triggerShape) triggerShape.update(spec);
			else triggerShape = v.addShape(el, spec);
			triggerShapeAt = at;

			if (l && panel) {
				const pour = {
					layoutFrequency: open ? SMOKED_POPOVER_POUR_FREQUENCY : SMOKED_POPOVER_RETRACT_FREQUENCY,
					layoutDamping: open ? SMOKED_POPOVER_POUR_DAMPING : SMOKED_POPOVER_RETRACT_DAMPING,
				};
				const neckSpec: GlassShapeSpec = {
					kind: "body",
					rect: l.neck,
					radius: Math.min(l.neck.width, l.neck.height) / 2,
					glow: g,
					swell: false,
					press: false,
					layoutFrequency: open
						? SMOKED_POPOVER_NECK_FREQUENCY
						: SMOKED_POPOVER_NECK_RETRACT_FREQUENCY,
					layoutDamping: open ? SMOKED_POPOVER_NECK_DAMPING : SMOKED_POPOVER_NECK_RETRACT_DAMPING,
				};
				const panelSpec: GlassShapeSpec = {
					kind: "body",
					rect: l.panelGlass,
					radius: PANEL_RADIUS,
					glow: g,
					swell: false,
					press: false,
					...pour,
				};
				if (!neckShape || !panelShape) {
					// Added as threads inside the trigger, then poured out.
					const closed = smokedPopoverLayout({
						trigger: { width: l.trigger.width, height: l.trigger.height },
						panel: { width: l.panel.width, height: l.panel.height },
						side: placement!.side,
						cross: placement!.cross,
						offset,
						open: false,
					});
					neckShape ??= v.addShape(null, { ...neckSpec, rect: closed.neck });
					panelShape ??= v.addShape(panel, { ...panelSpec, rect: closed.panelGlass });
				}
				neckShape.update(neckSpec);
				panelShape.update(panelSpec);
			} else {
				neckShape?.remove();
				panelShape?.remove();
				neckShape = panelShape = null;
			}
		});
	});

	// ---- context ---------------------------------------------------------------

	const context: SmokedPopoverContext = {
		get open() {
			return open;
		},
		get mounted() {
			return mounted;
		},
		contentId,
		triggerId,
		get side() {
			return placement?.side ?? side;
		},
		get dismissible() {
			return dismissible;
		},
		get triggerBox() {
			return layout?.trigger ?? null;
		},
		get panelBox() {
			return layout?.panel ?? null;
		},
		get triggerEl() {
			return triggerEl;
		},
		setTrigger(el) {
			triggerEl = el;
		},
		setPanel(el) {
			panelEl = el;
		},
		toggle() {
			setOpen(!open);
		},
		close() {
			setOpen(false);
		},
	};
	setContext(SMOKED_POPOVER_KEY, context);
</script>

<div
	{...rest}
	bind:this={ref}
	class={cn("fancy-smoked-popover", className)}
	style={rootStyle}
	data-state={open ? "open" : "closed"}
>
	<div
		bind:this={host}
		class="fancy-smoked-popover-host"
		data-glass-host=""
		data-glass-tone={tone === "auto" ? undefined : tone}
		data-side={placement?.side ?? side}
		data-mounted={mounted ? "" : undefined}
		data-placed={layout ? "" : undefined}
	>
		<canvas
			bind:this={canvas}
			class="fancy-smoked-popover-canvas"
			aria-hidden="true"
			data-glass-canvas=""
		></canvas>
		{@render children?.()}
	</div>
</div>

<style>
	/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
	   sets its color-scheme, so they follow the tone the engine resolved; before
	   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
	.fancy-smoked-popover {
		--sg-ink: light-dark(#17171c, #f2f1ec);
	}

	[data-glass-host][data-glass-tone="night"] {
		color-scheme: dark;
	}

	[data-glass-host][data-glass-tone="day"] {
		color-scheme: light;
	}

	/* The root holds the trigger's place in the flow. While the panel is in
	   the DOM it keeps the trigger's size and the host is lifted out of the
	   flow, around trigger and panel. It is not portalled: it paints in the
	   root's stacking context. */
	.fancy-smoked-popover {
		position: relative;
		display: inline-flex;
		vertical-align: middle;
		color: var(--sg-ink);
	}

	.fancy-smoked-popover-host {
		position: relative;
		display: inline-flex;
		isolation: isolate;
		-webkit-tap-highlight-color: transparent;
	}

	.fancy-smoked-popover-host[data-mounted] {
		position: absolute;
		left: var(--fancy-smoked-popover-x, 0px);
		top: var(--fancy-smoked-popover-y, 0px);
		width: var(--fancy-smoked-popover-w, auto);
		height: var(--fancy-smoked-popover-h, auto);
		z-index: 40;
	}

	.fancy-smoked-popover-canvas {
		position: absolute;
		inset: -24px;
		width: calc(100% + 48px);
		height: calc(100% + 48px);
		z-index: -1;
		pointer-events: none;
	}

	.fancy-smoked-popover-host:not([data-glass="on"]) > .fancy-smoked-popover-canvas {
		visibility: hidden;
	}

	@media (forced-colors: active) {
		.fancy-smoked-popover-canvas {
			display: none;
		}
	}
</style>
