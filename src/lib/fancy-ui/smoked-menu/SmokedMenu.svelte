<script lang="ts" module>
	import type { GlassTone } from "../_internals/glass/glass-engine.js";
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { GlassBackdrop } from "../_internals/glass/glass-engine.js";
	import type {
		SmokedPopoverAlign,
		SmokedPopoverSide,
	} from "../smoked-popover/smoked-popover-core.js";

	export interface SmokedMenuOwnProps {
		/** Whether the menu is open. Bindable. */
		open?: boolean;
		/** Called with the new value whenever the menu opens or closes, however it happened. */
		onOpenChange?: (open: boolean) => void;
		/** Side of the trigger the menu grows on. Flips when only the opposite side has room. */
		side?: SmokedPopoverSide;
		/** Alignment along the trigger's cross axis. Changes when the menu would leave the viewport. */
		align?: SmokedPopoverAlign;
		/** Gap between the trigger and the menu, CSS px. The glass neck crosses it. */
		offset?: number;
		/** Whether arrow keys wrap at the ends. */
		loop?: boolean;
		/** Colour of the light under the active item and of a press: a house hue name or a `#hex`. */
		glow?: string;
		/**
		 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
		 * `"auto"`: picked from what is behind the glass, again when the theme changes.
		 */
		tone?: GlassTone;
		/** What the glass shows through, as for SmokedGlass. */
		backdrop?: GlassBackdrop;
		/** A `SmokedMenuTrigger` and a `SmokedMenuContent`. */
		children?: Snippet;
		/** Additional CSS classes on the root (raise its `z-index` here if a later sibling paints over the menu). */
		class?: string;
		/** Bindable root element. */
		ref?: HTMLDivElement | null;
	}

	/** Own props plus native `<div>` attributes for the root. */
	export type SmokedMenuProps = SmokedMenuOwnProps &
		Omit<HTMLAttributes<HTMLDivElement>, keyof SmokedMenuOwnProps>;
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
	} from "../smoked-popover/smoked-popover-core.js";
	import {
		SMOKED_MENU_DESTRUCTIVE_HUE,
		SMOKED_MENU_LENS_DAMPING,
		SMOKED_MENU_LENS_FREQUENCY,
		SMOKED_MENU_LENS_LIGHT,
		SMOKED_MENU_LENS_RADIUS,
		SMOKED_MENU_RADIUS,
		smokedMenuLensRect,
	} from "./smoked-menu-core.js";
	import {
		SMOKED_MENU_ROOT_KEY,
		type SmokedMenuCloseOptions,
		type SmokedMenuRootContext,
	} from "./types.js";

	let {
		open = $bindable(false),
		onOpenChange,
		side = "bottom",
		align = "start",
		offset = 8,
		loop = true,
		glow = "violet",
		tone = "auto",
		backdrop = "none",
		children,
		class: className = "",
		ref = $bindable(null),
		style: consumerStyle,
		...rest
	}: SmokedMenuProps = $props();

	const uid = $props.id();
	const contentId = `${uid}-content`;
	const triggerId = `${uid}-trigger`;

	let host: HTMLDivElement;
	let canvas: HTMLCanvasElement;
	let triggerEl: HTMLElement | null = $state(null);
	let panelEl: HTMLElement | null = $state(null);
	let activeEl: HTMLElement | null = $state(null);
	let view: GlassView | null = $state.raw(null);
	let triggerShape: GlassShape | null = null;
	let triggerShapeAt = "";
	let panelShape: GlassShape | null = null;
	let neckShape: GlassShape | null = null;
	let lensShape: GlassShape | null = null;

	const reduced = createReducedMotion();
	$effect(() => reduced.start());

	// ---- open state ------------------------------------------------------------

	let focusEdge: "first" | "last" = "first";
	// Set by a close that must leave focus where it is (Tab moves on by itself).
	let keepFocus = false;

	function setOpen(next: boolean, options: SmokedMenuCloseOptions = {}): void {
		if (open === next) return;
		keepFocus = !next && options.returnFocus === false;
		open = next;
		onOpenChange?.(next);
	}

	let mounted = $state(false);
	let retractTimer: ReturnType<typeof setTimeout> | undefined;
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
					activeEl = null;
					mounted = true;
				}
			});
		} else if (untrack(() => mounted)) {
			untrack(() => {
				if (!keepFocus) returnFocus();
				keepFocus = false;
				activeEl = null;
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

	// Back to the trigger when focus was in the menu, or dropped to the page
	// as it went inert; never away from a control the user moved to.
	function returnFocus(): void {
		const doc = triggerEl?.ownerDocument;
		if (!doc || !triggerEl?.isConnected) return;
		const active = doc.activeElement;
		if (!active || active === doc.body || active === triggerEl || panelEl?.contains(active)) {
			triggerEl.focus();
		}
	}

	onDestroy(() => clearTimeout(retractTimer));

	// ---- measuring and placing -------------------------------------------------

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

	$effect(() => {
		const el = panelEl;
		if (!el || !mounted) return;
		const read = () => {
			// Offset sizes: a submenu inside the panel never counts.
			const r = { width: el.offsetWidth, height: el.offsetHeight };
			const prev = untrack(() => panelSize);
			if (!prev || prev.width !== r.width || prev.height !== r.height) panelSize = r;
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
				`--fancy-smoked-menu-x:${h.x}px`,
				`--fancy-smoked-menu-y:${h.y}px`,
				`--fancy-smoked-menu-w:${h.width}px`,
				`--fancy-smoked-menu-h:${h.height}px`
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
			triggerShape = panelShape = neckShape = lensShape = null;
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

	// Trigger, neck and panel: three bodies, as in SmokedPopover.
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
			const at = rect ? `${rect.x},${rect.y}` : "";
			if (triggerShape && triggerShapeAt !== at) {
				triggerShape.remove();
				triggerShape = null;
			}
			if (triggerShape) triggerShape.update(spec);
			else triggerShape = v.addShape(el, spec);
			triggerShapeAt = at;

			if (l && panel) {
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
					radius: SMOKED_MENU_RADIUS,
					glow: g,
					swell: false,
					press: false,
					layoutFrequency: open ? SMOKED_POPOVER_POUR_FREQUENCY : SMOKED_POPOVER_RETRACT_FREQUENCY,
					layoutDamping: open ? SMOKED_POPOVER_POUR_DAMPING : SMOKED_POPOVER_RETRACT_DAMPING,
				};
				if (!neckShape || !panelShape) {
					const closed = smokedPopoverLayout({
						trigger: { width: l.trigger.width, height: l.trigger.height },
						panel: { width: l.panel.width, height: l.panel.height },
						side: placement!.side,
						cross: placement!.cross,
						offset,
						open: false,
					});
					neckShape ??= v.addShape(null, { ...neckSpec, rect: closed.neck });
					panelShape ??= v.addShape(null, { ...panelSpec, rect: closed.panelGlass });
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

	// The active item: a lens holding a soft light, sliding between rows.
	let lensTick = $state(0);
	$effect(() => {
		const v = view;
		const l = layout;
		const el = activeEl;
		const panel = panelEl;
		const g = glow;
		void lensTick;
		if (!v) return;
		untrack(() => {
			const rect =
				l && open && el && panel?.contains(el)
					? smokedMenuLensRect(
							{ x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight },
							l.panel
						)
					: null;
			if (!rect || !panel) {
				lensShape?.remove();
				lensShape = null;
				return;
			}
			const spec: GlassShapeSpec = {
				kind: "lens",
				rect,
				radius: SMOKED_MENU_LENS_RADIUS,
				glow: el?.dataset.variant === "destructive" ? SMOKED_MENU_DESTRUCTIVE_HUE : g,
				light: SMOKED_MENU_LENS_LIGHT,
				swell: false,
				press: true,
				layoutFrequency: SMOKED_MENU_LENS_FREQUENCY,
				layoutDamping: SMOKED_MENU_LENS_DAMPING,
			};
			if (lensShape) lensShape.update(spec);
			// On the panel: a press in the menu lights the lens from the press point.
			else lensShape = v.addShape(panel, spec);
		});
	});

	// ---- context ---------------------------------------------------------------

	const context: SmokedMenuRootContext = {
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
		get loop() {
			return loop;
		},
		get glow() {
			return glow;
		},
		get backdrop() {
			return backdrop;
		},
		get tone() {
			return tone;
		},
		get focusEdge() {
			return focusEdge;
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
		setActive(el) {
			if (activeEl === el) lensTick++;
			else activeEl = el;
		},
		openWithFocus(edge) {
			focusEdge = edge;
			setOpen(true);
		},
		close(options) {
			setOpen(false, options);
		},
	};
	setContext(SMOKED_MENU_ROOT_KEY, context);
</script>

<div
	{...rest}
	bind:this={ref}
	class={cn("fancy-smoked-menu", className)}
	style={rootStyle}
	data-state={open ? "open" : "closed"}
>
	<div
		bind:this={host}
		class="fancy-smoked-menu-host"
		data-glass-host=""
		data-glass-tone={tone === "auto" ? undefined : tone}
		data-side={placement?.side ?? side}
		data-mounted={mounted ? "" : undefined}
		data-placed={layout ? "" : undefined}
	>
		<canvas
			bind:this={canvas}
			class="fancy-smoked-menu-canvas"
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
	.fancy-smoked-menu {
		--sg-ink: light-dark(#17171c, #f2f1ec);
	}

	[data-glass-host][data-glass-tone="night"] {
		color-scheme: dark;
	}

	[data-glass-host][data-glass-tone="day"] {
		color-scheme: light;
	}

	/* The root holds the trigger's place in the flow; while the menu is in the
	   DOM the host is lifted out of the flow around trigger and panel. It is
	   not portalled: it paints in the root's stacking context. */
	.fancy-smoked-menu {
		position: relative;
		display: inline-flex;
		vertical-align: middle;
		color: var(--sg-ink);
	}

	.fancy-smoked-menu-host {
		position: relative;
		display: inline-flex;
		isolation: isolate;
		-webkit-tap-highlight-color: transparent;
	}

	.fancy-smoked-menu-host[data-mounted] {
		position: absolute;
		left: var(--fancy-smoked-menu-x, 0px);
		top: var(--fancy-smoked-menu-y, 0px);
		width: var(--fancy-smoked-menu-w, auto);
		height: var(--fancy-smoked-menu-h, auto);
		z-index: 40;
	}

	.fancy-smoked-menu-canvas {
		position: absolute;
		inset: -24px;
		width: calc(100% + 48px);
		height: calc(100% + 48px);
		z-index: -1;
		pointer-events: none;
	}

	.fancy-smoked-menu-host:not([data-glass="on"]) > .fancy-smoked-menu-canvas {
		visibility: hidden;
	}

	@media (forced-colors: active) {
		.fancy-smoked-menu-canvas {
			display: none;
		}
	}
</style>
