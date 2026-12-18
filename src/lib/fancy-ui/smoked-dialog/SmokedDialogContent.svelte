<script lang="ts" module>
	import type { GlassTone } from "../_internals/glass/glass-engine.js";
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { GlassBackdrop } from "../_internals/glass/glass-engine.js";

	export interface SmokedDialogContentProps extends Omit<
		HTMLAttributes<HTMLDivElement>,
		"class" | "role" | "id" | "children"
	> {
		/**
		 * Element to focus when the dialog opens. Default: the first focusable element; in an
		 * alert dialog, the first SmokedDialogClose that is not `destructive`.
		 */
		initialFocus?: HTMLElement | null;
		/** Colour of the light the rim catches as the pane lands: a house hue or a `#hex`. */
		glow?: string;
		/**
		 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
		 * `"auto"`: picked from what is behind the glass, again when the theme changes.
		 */
		tone?: GlassTone;
		/**
		 * What the glass shows through: `"page"` (the dimmed page behind the pane, the default),
		 * `"none"` (flat smoke), an `<img>` or `<canvas>` on the page, a detached image, or a
		 * provider object.
		 */
		backdrop?: GlassBackdrop;
		/** Additional CSS classes on the glass pane (width, padding, radius). */
		class?: string;
		/** The dialog element (`role="dialog"` or `"alertdialog"`). */
		ref?: HTMLDivElement | null;
		/** Title, description, body and actions. */
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import { portal } from "../_internals/portal.js";
	import { focusTrap } from "../_internals/focus-trap.js";
	import { dismissable } from "../_internals/dismissable.js";
	import { scrollLock } from "../_internals/scroll-lock.js";
	import { createReducedMotion } from "../_internals/motion/media-query.svelte.js";
	import { DURATIONS, EASINGS } from "../_internals/motion/tokens.js";
	import {
		attachGlass,
		type GlassShape,
		type GlassView,
	} from "../_internals/glass/glass-engine.js";
	import { SPRING_MAX_DT } from "../_internals/glass/glass-spring.js";
	import { getSmokedDialogContext } from "./context.js";
	import {
		SMOKED_DIALOG_FALLBACK_EASING,
		SMOKED_DIALOG_LANDING_HOLD_MS,
		smokedDialogExitTo,
		smokedDialogLandingMs,
		smokedDialogRiseDuration,
		smokedDialogRiseEasing,
		smokedDialogRiseFrom,
	} from "./smoked-dialog-core.js";

	let {
		initialFocus = null,
		glow = "violet",
		tone = "auto",
		backdrop = "page",
		class: className = "",
		ref = $bindable(null),
		children,
		...rest
	}: SmokedDialogContentProps = $props();

	const ctx = getSmokedDialogContext("SmokedDialogContent");
	const reduced = createReducedMotion();
	$effect(() => reduced.start());

	// Mounted while open and while the pane leaves; `leaving` covers the exit.
	let mounted = $state(untrack(() => ctx.open));
	let leaving = $state(false);
	let host: HTMLDivElement | undefined = $state();
	let canvas: HTMLCanvasElement | undefined = $state();
	let inner: HTMLDivElement | undefined = $state();
	let view: GlassView | null = $state.raw(null);
	let shape: GlassShape | null = null;

	let returnFocusNow: (() => void) | null = null;
	let rearmFocusTrap: (() => void) | null = null;
	let animations: Animation[] = [];
	let exitTimer: ReturnType<typeof setTimeout> | undefined;
	let landRaf = 0;

	function stopMotion(): void {
		for (const a of animations) a.cancel();
		animations = [];
		cancelAnimationFrame(landRaf);
		landRaf = 0;
		shape?.release();
		shape?.update({ press: false });
	}

	$effect(() => {
		const isOpen = ctx.open;
		untrack(() => {
			if (isOpen) {
				clearTimeout(exitTimer);
				if (!mounted) {
					mounted = true; // the rise starts once the pane is in the document
				} else if (leaving) {
					// Opened again while leaving: same pane, trap re-armed, rise again.
					leaving = false;
					rearmFocusTrap?.();
					rise();
				}
			} else if (mounted && !leaving) {
				leaving = true;
				// Focus goes back at once, not after the exit.
				returnFocusNow?.();
				leave();
			}
		});
	});

	$effect(() => {
		if (ref) untrack(rise);
	});

	$effect(() => () => {
		stopMotion();
		clearTimeout(exitTimer);
	});

	/** The pane rises on a spring with a slight overshoot; the rim catches light as it lands. */
	function rise(): void {
		stopMotion();
		const el = ref;
		if (!el || reduced.current || typeof el.animate !== "function") return;
		const keyframes = [{ transform: smokedDialogRiseFrom() }, { transform: "none" }];
		let move: Animation;
		try {
			move = el.animate(keyframes, {
				duration: smokedDialogRiseDuration(),
				easing: smokedDialogRiseEasing(),
			});
		} catch {
			// No `linear()` easing in this browser: a fixed overshooting curve.
			move = el.animate(keyframes, {
				duration: DURATIONS.entrance,
				easing: SMOKED_DIALOG_FALLBACK_EASING,
			});
		}
		const fade = el.animate([{ opacity: 0 }, { opacity: 1 }], {
			duration: DURATIONS.base,
			easing: EASINGS.out,
		});
		animations = [move, fade];
		landing();
		// The glass read the page while it was still rising: read it again in place.
		move.finished.then(() => view?.refresh()).catch(() => {});
	}

	/**
	 * A short light on the upper rim, from the side the key light comes from,
	 * when the pane first reaches its place. Timed on animation frames, like
	 * the glass, so a busy frame delays both alike.
	 */
	function landing(): void {
		if (reduced.current) return;
		const at = smokedDialogLandingMs();
		const off = at + SMOKED_DIALOG_LANDING_HOLD_MS;
		let t = 0;
		let last = -1;
		let lit = false;
		const loop = (now: number) => {
			if (last >= 0) t += Math.min(Math.max(now - last, 0), SPRING_MAX_DT * 1000);
			last = now;
			const s = shape;
			if (!lit && t >= at && s && host) {
				const r = host.getBoundingClientRect();
				s.update({ press: true });
				s.press(r.left + r.width * 0.3, r.top + 1);
				lit = true;
			}
			if (t >= off) {
				landRaf = 0;
				s?.release();
				s?.update({ press: false });
				return;
			}
			landRaf = requestAnimationFrame(loop);
		};
		landRaf = requestAnimationFrame(loop);
	}

	function leave(): void {
		stopMotion();
		const el = ref;
		if (!el || reduced.current || typeof el.animate !== "function") {
			finish();
			return;
		}
		animations = [
			el.animate(
				[
					{ transform: "none", opacity: 1 },
					{ transform: smokedDialogExitTo(), opacity: 0 },
				],
				{ duration: DURATIONS.exit, easing: EASINGS.in, fill: "forwards" }
			),
		];
		exitTimer = setTimeout(finish, DURATIONS.exit);
	}

	function finish(): void {
		stopMotion();
		mounted = false;
		leaving = false;
	}

	// The trap, with the alert default for the first focus resolved on the mounted pane.
	function trap(node: HTMLElement) {
		const leastDestructive = ctx.alert
			? node.querySelector<HTMLElement>(
					"[data-smoked-dialog-close]:not([data-destructive]):not([disabled])"
				)
			: null;
		return focusTrap(node, {
			initialFocus: initialFocus ?? leastDestructive,
			fallbackFocus: () => ctx.trigger,
			onActivate: (returnNow, rearm) => {
				returnFocusNow = returnNow;
				rearmFocusTrap = rearm;
			},
		});
	}

	// ---- glass ---------------------------------------------------------------

	$effect(() => {
		const h = host;
		const c = canvas;
		const i = inner;
		if (!h || !c || !i) return;
		const v = untrack(() =>
			attachGlass({ tone, host: h, canvas: c, inner: i, backdrop, reducedMotion: reduced.current })
		);
		if (!v) return;
		const radius = parseFloat(getComputedStyle(h).borderTopLeftRadius) || 0;
		shape = untrack(() =>
			v.addShape(h, { kind: "body", radius, glow, swell: false, press: false })
		);
		view = v;
		return () => {
			view = null;
			shape = null;
			v.detach();
		};
	});

	$effect(() => {
		view?.update({ tone, backdrop, reducedMotion: reduced.current });
	});

	$effect(() => {
		const g = glow;
		untrack(() => shape?.update({ glow: g }));
	});
</script>

{#if mounted}
	<div
		use:portal
		class="fancy-smoked-dialog-scrim"
		data-state={leaving ? "closing" : "open"}
		aria-hidden="true"
	></div>
	<!-- `portal` first, then the trap, on the same element: the trap focuses a
	     node that is already in the document. -->
	<div
		{...rest}
		bind:this={ref}
		use:portal
		use:scrollLock
		use:trap
		use:dismissable={{
			onDismiss: () => ctx.setOpen(false),
			escape: ctx.alert || ctx.dismissible,
			outsideClick: !ctx.alert && ctx.dismissible,
			exclude: () => [ctx.trigger],
			active: () => ctx.open,
			keepFocus: true,
		}}
		id={ctx.contentId}
		role={ctx.alert ? "alertdialog" : "dialog"}
		aria-modal="true"
		aria-labelledby={ctx.titled ? ctx.titleId : undefined}
		aria-describedby={ctx.described ? ctx.descriptionId : undefined}
		tabindex="-1"
		class="fancy-smoked-dialog-panel"
		data-state={leaving ? "closing" : "open"}
		inert={leaving}
	>
		<div
			bind:this={host}
			class={cn(
				"fancy-smoked-dialog relative isolate w-[calc(100vw-2rem)] max-w-md rounded-[28px]",
				className
			)}
			data-glass-host=""
			data-glass-tone={tone === "auto" ? undefined : tone}
		>
			<canvas
				bind:this={canvas}
				class="fancy-smoked-dialog-canvas"
				aria-hidden="true"
				data-glass-canvas=""
			></canvas>
			<div bind:this={inner} class="fancy-smoked-dialog-inner">
				{@render children?.()}
			</div>
		</div>
	</div>
{/if}

<style>
	/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
	   sets its color-scheme, so they follow the tone the engine resolved; before
	   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
	.fancy-smoked-dialog-scrim,
	.fancy-smoked-dialog-panel {
		--sg-edge-14: light-dark(rgb(23 23 28 / 0.12), rgb(242 241 236 / 0.14));
		--sg-edge-top-18: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.18));
		--sg-ink: light-dark(#17171c, #f2f1ec);
		--sg-line-25: light-dark(rgb(23 23 28 / 0.25), rgb(242 241 236 / 0.25));
		--sg-shadow-55: light-dark(rgb(22 24 36 / 0.18), rgb(0 0 0 / 0.55));
		--sg-sheen-07: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.07));
		--sg-surface-84: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.84));
	}

	[data-glass-host][data-glass-tone="night"] {
		color-scheme: dark;
	}

	[data-glass-host][data-glass-tone="day"] {
		color-scheme: light;
	}

	/* The page dims behind the pane; the pane's glass reads the dimmed page. */
	.fancy-smoked-dialog-scrim {
		position: fixed;
		inset: 0;
		z-index: 50;
		background: light-dark(rgb(28 30 40 / 0.22), rgb(6 6 9 / 0.52));
	}

	.fancy-smoked-dialog-scrim[data-state="closing"] {
		opacity: 0;
	}

	.fancy-smoked-dialog-panel {
		position: fixed;
		top: 50%;
		left: 50%;
		z-index: 50;
		translate: -50% -50%;
		outline: none;
		color: var(--sg-ink);
		-webkit-tap-highlight-color: transparent;
	}

	.fancy-smoked-dialog-canvas {
		position: absolute;
		inset: -24px;
		width: calc(100% + 48px);
		height: calc(100% + 48px);
		z-index: -1;
		pointer-events: none;
	}

	.fancy-smoked-dialog-inner {
		display: flex;
		flex-direction: column;
		gap: 12px;
		max-height: calc(100dvh - 2rem);
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 24px;
		border-radius: inherit;
		scrollbar-width: thin;
		scrollbar-color: var(--sg-line-25) transparent;
	}

	@media (prefers-reduced-motion: no-preference) {
		.fancy-smoked-dialog-scrim {
			animation: fancy-smoked-dialog-scrim var(--ft-duration-base, 300ms)
				var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1)) both;
			transition: opacity var(--ft-duration-exit, 200ms)
				var(--ft-ease-in, cubic-bezier(0.7, 0, 0.84, 0));
		}
	}

	@keyframes fancy-smoked-dialog-scrim {
		from {
			opacity: 0;
		}
	}

	/* CSS glass: before the first frame and without WebGL2. A deeper frost than
	   the small controls: a pane this size carries a lot of text. */
	.fancy-smoked-dialog:not([data-glass="on"]) {
		background: linear-gradient(180deg, var(--sg-sheen-07), transparent 30%), var(--sg-surface-84);
		box-shadow:
			inset 0 1px 0 var(--sg-edge-top-18),
			inset 0 0 0 1px var(--sg-edge-14),
			0 24px 48px -16px var(--sg-shadow-55);
		-webkit-backdrop-filter: blur(24px) saturate(140%);
		backdrop-filter: blur(24px) saturate(140%);
	}

	.fancy-smoked-dialog:not([data-glass="on"]) > .fancy-smoked-dialog-canvas {
		visibility: hidden;
	}

	@media (forced-colors: active) {
		.fancy-smoked-dialog-canvas {
			display: none;
		}

		.fancy-smoked-dialog,
		.fancy-smoked-dialog:not([data-glass="on"]) {
			background: Canvas;
			color: CanvasText;
			border: 1px solid CanvasText;
			box-shadow: none;
			backdrop-filter: none;
		}
	}
</style>
