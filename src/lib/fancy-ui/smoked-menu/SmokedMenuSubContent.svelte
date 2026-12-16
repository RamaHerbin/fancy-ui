<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";

	export interface SmokedMenuSubContentOwnProps {
		/** Items, labels, separators, groups and nested submenus. */
		children?: Snippet;
		/** Additional CSS classes on the panel. */
		class?: string;
		/** Bindable panel element. */
		ref?: HTMLDivElement | null;
	}

	/** Own props plus native `<div>` attributes for the panel; `role`, `id` and `tabindex` stay the component's. */
	export type SmokedMenuSubContentProps = SmokedMenuSubContentOwnProps &
		Omit<HTMLAttributes<HTMLDivElement>, keyof SmokedMenuSubContentOwnProps>;
</script>

<script lang="ts">
	import { getContext, onDestroy, setContext, tick, untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import { dismissable } from "../_internals/dismissable.js";
	import { createMenuFocus } from "../_internals/menu.svelte.js";
	import { createReducedMotion } from "../_internals/motion/media-query.svelte.js";
	import {
		attachGlass,
		type GlassShape,
		type GlassShapeSpec,
		type GlassView,
	} from "../_internals/glass/glass-engine.js";
	import type { SmokedPopoverSize } from "../smoked-popover/smoked-popover-core.js";
	import { createOpenSubs, handleMenuKey, isRtl, ownsKey } from "./menu-keys.js";
	import {
		SMOKED_MENU_DESTRUCTIVE_HUE,
		SMOKED_MENU_LENS_DAMPING,
		SMOKED_MENU_LENS_FREQUENCY,
		SMOKED_MENU_LENS_LIGHT,
		SMOKED_MENU_LENS_RADIUS,
		SMOKED_MENU_RADIUS,
		SMOKED_MENU_SUB_DAMPING,
		SMOKED_MENU_SUB_FREQUENCY,
		smokedMenuLensRect,
		smokedMenuSubGlass,
		smokedMenuSubPlace,
		type SmokedMenuSubPlacement,
	} from "./smoked-menu-core.js";
	import {
		SMOKED_MENU_LEVEL_KEY,
		SMOKED_MENU_SUB_KEY,
		type SmokedMenuLevel,
		type SmokedMenuSubContext,
	} from "./types.js";

	let {
		children,
		class: className = "",
		ref = $bindable(null),
		onkeydown,
		onmouseenter,
		onmouseleave,
		...rest
	}: SmokedMenuSubContentProps = $props();

	const parent = getContext<SmokedMenuLevel>(SMOKED_MENU_LEVEL_KEY);
	const sub = getContext<SmokedMenuSubContext>(SMOKED_MENU_SUB_KEY);

	const reduced = createReducedMotion();
	$effect(() => reduced.start());

	const focus = createMenuFocus();
	onDestroy(() => focus.destroy());
	const subs = createOpenSubs();
	let activeEl: HTMLElement | null = $state(null);
	let lensTick = $state(0);

	const level: SmokedMenuLevel = {
		get focus() {
			return focus;
		},
		get live() {
			return sub.live;
		},
		get glow() {
			return parent.glow;
		},
		get backdrop() {
			return parent.backdrop;
		},
		get tone() {
			return parent.tone;
		},
		get panel() {
			return ref;
		},
		closeAll(options) {
			parent.closeAll(options);
		},
		setActive(el) {
			if (activeEl === el) lensTick++;
			else activeEl = el;
		},
		...subs,
	};
	setContext(SMOKED_MENU_LEVEL_KEY, level);

	// ---- placement ---------------------------------------------------------------

	let size = $state.raw<SmokedPopoverSize | null>(null);
	let placement = $state.raw<SmokedMenuSubPlacement | null>(null);

	$effect(() => {
		const el = ref;
		if (!el || !sub.mounted) return;
		const read = () => {
			const next = { width: el.offsetWidth, height: el.offsetHeight };
			const prev = untrack(() => size);
			if (!prev || prev.width !== next.width || prev.height !== next.height) size = next;
		};
		read();
		if (typeof ResizeObserver === "undefined") return;
		const ro = new ResizeObserver(read);
		ro.observe(el);
		return () => ro.disconnect();
	});

	$effect(() => {
		const s = size;
		const row = sub.triggerEl;
		const panel = parent.panel;
		if (!s || !row || !panel) return;
		untrack(() => {
			const pr = panel.getBoundingClientRect();
			const rr = row.getBoundingClientRect();
			const win = panel.ownerDocument.defaultView;
			const next = smokedMenuSubPlace({
				panel: { x: pr.left, y: pr.top, width: panel.offsetWidth, height: panel.offsetHeight },
				row: { x: rr.left, y: rr.top, width: rr.width, height: rr.height },
				rowTop: row.offsetTop,
				size: s,
				rtl: isRtl(panel),
				viewport: win
					? { width: win.innerWidth, height: win.innerHeight }
					: { width: Infinity, height: Infinity },
			});
			placement = next;
			sub.setSide(next.side);
		});
	});

	// Focus moves in when the submenu was opened by a key or a click, once per request.
	$effect(() => {
		const request = sub.focusRequest;
		if (request > 0 && sub.open && ref) {
			void tick().then(() => {
				if (sub.open && sub.takeFocusRequest()) focus.moveToEdge("first");
			});
		}
	});

	const frameStyle = $derived(
		placement
			? `--fancy-smoked-menu-sub-x:${placement.box.x}px;--fancy-smoked-menu-sub-y:${placement.box.y}px;--fancy-smoked-menu-sub-w:${placement.box.width}px;--fancy-smoked-menu-sub-h:${placement.box.height}px`
			: undefined
	);

	// ---- glass -----------------------------------------------------------------

	let host: HTMLDivElement | undefined = $state();
	let canvas: HTMLCanvasElement | undefined = $state();
	let view: GlassView | null = $state.raw(null);
	let panelShape: GlassShape | null = null;
	let lensShape: GlassShape | null = null;

	$effect(() => {
		const h = host;
		const c = canvas;
		if (!h || !c) return;
		const v = untrack(() =>
			attachGlass({
				tone: parent.tone,
				host: h,
				canvas: c,
				backdrop: parent.backdrop,
				reducedMotion: reduced.current,
			})
		);
		if (!v) return;
		view = v;
		return () => {
			view = null;
			panelShape = lensShape = null;
			v.detach();
		};
	});

	$effect(() => {
		view?.update({ tone: parent.tone, backdrop: parent.backdrop, reducedMotion: reduced.current });
	});

	// The panel pours out of the row that opened it and draws back into it.
	$effect(() => {
		const v = view;
		const p = placement;
		const isOpen = sub.open;
		const row = sub.triggerEl;
		if (!v || !p || !row) return;
		untrack(() => {
			const glass = (open: boolean) =>
				smokedMenuSubGlass({
					side: p.side,
					size: p.box,
					rowMiddle: row.offsetTop + row.offsetHeight / 2 - p.box.y,
					rowHeight: row.offsetHeight,
					open,
				});
			const spec: GlassShapeSpec = {
				kind: "body",
				rect: glass(isOpen),
				radius: SMOKED_MENU_RADIUS,
				swell: false,
				press: false,
				layoutFrequency: SMOKED_MENU_SUB_FREQUENCY,
				layoutDamping: SMOKED_MENU_SUB_DAMPING,
			};
			if (!panelShape) panelShape = v.addShape(null, { ...spec, rect: glass(false) });
			panelShape.update(spec);
		});
	});

	$effect(() => {
		const v = view;
		const el = activeEl;
		const isOpen = sub.open;
		const panel = ref;
		const glow = parent.glow;
		void lensTick;
		void placement;
		if (!v) return;
		untrack(() => {
			const rect =
				isOpen && el && panel?.contains(el)
					? smokedMenuLensRect(
							{ x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight },
							{ x: 0, y: 0 }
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
				glow: el?.dataset.variant === "destructive" ? SMOKED_MENU_DESTRUCTIVE_HUE : glow,
				light: SMOKED_MENU_LENS_LIGHT,
				swell: false,
				press: true,
				layoutFrequency: SMOKED_MENU_LENS_FREQUENCY,
				layoutDamping: SMOKED_MENU_LENS_DAMPING,
			};
			if (lensShape) lensShape.update(spec);
			else lensShape = v.addShape(panel, spec);
		});
	});

	// ---- keys and pointer ------------------------------------------------------

	function handleKeydown(event: KeyboardEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		if (ownsKey(event, ref)) {
			// The key back toward the parent closes this level: Left, or Right in RTL.
			if (event.key === (isRtl(ref) ? "ArrowRight" : "ArrowLeft")) {
				event.preventDefault();
				sub.closeSub(true);
			} else {
				handleMenuKey(event, focus, {
					onTab: () => parent.closeAll({ returnFocus: false }),
				});
			}
		}
		(onkeydown as ((e: typeof event) => void) | null | undefined)?.(event);
	}
</script>

{#if sub.mounted}
	<div class="fancy-smoked-menu-sub-frame" style={frameStyle}>
		<div
			bind:this={host}
			class="fancy-smoked-menu-sub-host"
			data-glass-host=""
			data-glass-tone={parent.tone === "auto" ? undefined : parent.tone}
			data-side={sub.side}
			data-placed={placement ? "" : undefined}
		>
			<canvas
				bind:this={canvas}
				class="fancy-smoked-menu-sub-canvas"
				aria-hidden="true"
				data-glass-canvas=""
			></canvas>
			<div
				{...rest}
				bind:this={ref}
				id={sub.contentId}
				role="menu"
				aria-labelledby={sub.triggerId}
				aria-orientation="vertical"
				tabindex="-1"
				class={cn(
					"fancy-smoked-menu-panel w-max max-w-[calc(100vw-32px)] min-w-[10rem]",
					className
				)}
				data-state={sub.open ? "open" : "closing"}
				data-side={sub.side}
				data-placed={placement ? "" : undefined}
				inert={!sub.open}
				onkeydown={handleKeydown}
				onmouseenter={(e) => {
					sub.keepOpen();
					onmouseenter?.(e);
				}}
				onmouseleave={(e) => {
					sub.scheduleClose();
					onmouseleave?.(e);
				}}
				use:dismissable={{
					onDismiss: () => sub.closeSub(true),
					exclude: () => [sub.triggerEl],
					active: () => sub.live,
				}}
			>
				{@render children?.()}
			</div>
		</div>
	</div>
{/if}

<style>
	/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
	   sets its color-scheme, so they follow the tone the engine resolved; before
	   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
	.fancy-smoked-menu-sub-frame {
		--sg-edge-14: light-dark(rgb(23 23 28 / 0.12), rgb(242 241 236 / 0.14));
		--sg-edge-top-16: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.16));
		--sg-shadow-50: light-dark(rgb(22 24 36 / 0.16), rgb(0 0 0 / 0.5));
		--sg-sheen-06: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.06));
		--sg-surface-90: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.9));
	}

	[data-glass-host][data-glass-tone="night"] {
		color-scheme: dark;
	}

	[data-glass-host][data-glass-tone="day"] {
		color-scheme: light;
	}

	/* Carries the placement variables; takes no box of its own. */
	.fancy-smoked-menu-sub-frame {
		display: contents;
	}

	/* A submenu is its own glass view, placed beside its parent panel and
	   inside it in the DOM (never portalled), above the parent's rows. */
	.fancy-smoked-menu-sub-host {
		position: absolute;
		left: var(--fancy-smoked-menu-sub-x, 0px);
		top: var(--fancy-smoked-menu-sub-y, 0px);
		width: var(--fancy-smoked-menu-sub-w, auto);
		height: var(--fancy-smoked-menu-sub-h, auto);
		isolation: isolate;
		z-index: 1;
	}

	.fancy-smoked-menu-sub-canvas {
		position: absolute;
		inset: -24px;
		width: calc(100% + 48px);
		height: calc(100% + 48px);
		z-index: -1;
		pointer-events: none;
	}

	.fancy-smoked-menu-sub-host:not([data-glass="on"]) > .fancy-smoked-menu-sub-canvas {
		visibility: hidden;
	}

	.fancy-smoked-menu-sub-host:not([data-glass="on"]) > :global(.fancy-smoked-menu-panel) {
		background: linear-gradient(180deg, var(--sg-sheen-06), transparent 45%), var(--sg-surface-90);
		box-shadow:
			inset 0 1px 0 var(--sg-edge-top-16),
			inset 0 0 0 1px var(--sg-edge-14),
			0 12px 28px -10px var(--sg-shadow-50);
		-webkit-backdrop-filter: blur(14px) saturate(140%);
		backdrop-filter: blur(14px) saturate(140%);
	}

	@media (forced-colors: active) {
		.fancy-smoked-menu-sub-canvas {
			display: none;
		}
	}
</style>
