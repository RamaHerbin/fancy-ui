<script lang="ts">
import type { HTMLAttributes } from "vue";
import type { GlassBackdrop, GlassTone } from "../../internals/glass/glass-engine.js";

export interface SmokedDialogContentProps {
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
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import { onBeforeUnmount, ref, shallowRef, useTemplateRef, watch } from "vue";
import { cn } from "../../utils.js";
import Portal from "../../internals/Portal.vue";
import { useFocusTrap } from "../../internals/use-focus-trap.js";
import { useDismissable } from "../../internals/use-dismissable.js";
import { useScrollLock } from "../../internals/use-scroll-lock.js";
import { useReducedMotion } from "../../internals/motion/use-media-query.js";
import { DURATIONS, EASINGS } from "../../internals/motion/tokens.js";
import {
	attachGlass,
	type GlassShape,
	type GlassView,
} from "../../internals/glass/glass-engine.js";
import { SPRING_MAX_DT } from "../../internals/glass/glass-spring.js";
import { SMOKED_DIALOG_CONTEXT } from "./context.js";
import {
	SMOKED_DIALOG_FALLBACK_EASING,
	SMOKED_DIALOG_LANDING_HOLD_MS,
	smokedDialogExitTo,
	smokedDialogLandingMs,
	smokedDialogRiseDuration,
	smokedDialogRiseEasing,
	smokedDialogRiseFrom,
} from "./smoked-dialog-core.js";

defineOptions({ name: "SmokedDialogContent", inheritAttrs: false });

const {
	initialFocus = null,
	glow = "violet",
	tone = "auto",
	backdrop = "page",
	class: className = "",
} = defineProps<SmokedDialogContentProps>();

defineSlots<{
	/** Title, description, body and actions. */
	default?: () => unknown;
}>();

const ctx = SMOKED_DIALOG_CONTEXT.useRequired();
const reduced = useReducedMotion();

// The dialog element (`role="dialog"` or `"alertdialog"`).
const panel = useTemplateRef<HTMLDivElement>("panel");
defineExpose({ ref: panel });

// Mounted while open and while the pane leaves; `leaving` covers the exit.
const mounted = ref(ctx.open);
const leaving = ref(false);
const host = useTemplateRef<HTMLDivElement>("host");
const canvas = useTemplateRef<HTMLCanvasElement>("canvas");
const inner = useTemplateRef<HTMLDivElement>("inner");
// Shallow ref: the engine objects hold DOM nodes and GL state, never made reactive.
const view = shallowRef<GlassView | null>(null);
let shape: GlassShape | null = null;

let animations: Animation[] = [];
let exitTimer: ReturnType<typeof setTimeout> | undefined;
let landRaf = 0;

function stopMotion(): void {
	for (const a of animations) a.cancel();
	animations = [];
	if (landRaf) cancelAnimationFrame(landRaf);
	landRaf = 0;
	shape?.release();
	shape?.update({ press: false });
}

// The trap: the first focus is the caller's `initialFocus`, or in an alert the
// least destructive Close. The options are read when the trap attaches, on the
// mounted panel.
const trap = useFocusTrap(panel, () => ({
	initialFocus:
		initialFocus ??
		(ctx.alert
			? (panel.value?.querySelector<HTMLElement>(
					"[data-smoked-dialog-close]:not([data-destructive]):not([disabled])"
				) ?? null)
			: null),
	fallbackFocus: () => ctx.trigger,
}));

// The scrim and the panel stay until the exit ends, so the page stays locked
// and the layer stays on the stack through it.
useScrollLock(() => mounted.value);

const handleDismiss = () => ctx.setOpen(false);
const excludeTrigger = () => [ctx.trigger];
useDismissable(panel, () => ({
	onDismiss: handleDismiss,
	escape: ctx.alert || ctx.dismissible,
	outsideClick: !ctx.alert && ctx.dismissible,
	exclude: excludeTrigger,
	active: () => ctx.open,
	keepFocus: true,
}));

watch(
	() => ctx.open,
	(isOpen) => {
		if (isOpen) {
			clearTimeout(exitTimer);
			if (!mounted.value) {
				mounted.value = true; // the rise starts once the pane is in the document
			} else if (leaving.value) {
				// Opened again while leaving: same pane, trap re-armed, rise again.
				leaving.value = false;
				trap.rearm();
				rise();
			}
		} else if (mounted.value && !leaving.value) {
			leaving.value = true;
			// Focus goes back at once, not after the exit.
			trap.returnFocusNow();
			leave();
		}
	},
	{ flush: "post" }
);

watch(
	panel,
	(el) => {
		if (el) rise();
	},
	{ flush: "post" }
);

onBeforeUnmount(() => {
	stopMotion();
	clearTimeout(exitTimer);
});

/** The pane rises on a spring with a slight overshoot; the rim catches light as it lands. */
function rise(): void {
	stopMotion();
	const el = panel.value;
	if (!el || reduced.value || typeof el.animate !== "function") return;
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
	move.finished.then(() => view.value?.refresh()).catch(() => {});
}

/**
 * A short light on the upper rim, from the side the key light comes from,
 * when the pane first reaches its place. Timed on animation frames, like
 * the glass, so a busy frame delays both alike.
 */
function landing(): void {
	if (reduced.value) return;
	const at = smokedDialogLandingMs();
	const off = at + SMOKED_DIALOG_LANDING_HOLD_MS;
	let t = 0;
	let last = -1;
	let lit = false;
	const loop = (now: number) => {
		if (last >= 0) t += Math.min(Math.max(now - last, 0), SPRING_MAX_DT * 1000);
		last = now;
		const s = shape;
		const h = host.value;
		if (!lit && t >= at && s && h) {
			const r = h.getBoundingClientRect();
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
	const el = panel.value;
	if (!el || reduced.value || typeof el.animate !== "function") {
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
	mounted.value = false;
	leaving.value = false;
}

// ---- glass ---------------------------------------------------------------

// Detaches the pane's view once, whichever comes first: the pane leaving the
// document or the component unmounting.
let releaseGlass: (() => void) | null = null;
function detachGlass(): void {
	const release = releaseGlass;
	releaseGlass = null;
	release?.();
}

// `mounted` is a source as well as the three refs: on the Vue 3.5 floor the refs
// inside the `v-if` are not reset when the pane unmounts, so they alone would
// never re-run this and the view would outlive the pane.
watch(
	[host, canvas, inner, mounted],
	([h, c, i, isMounted], _prev, onCleanup) => {
		if (!isMounted || !h || !c || !i) return;
		const v = attachGlass({
			host: h,
			canvas: c,
			inner: i,
			tone,
			backdrop,
			reducedMotion: reduced.value,
		});
		if (!v) return;
		const radius = parseFloat(getComputedStyle(h).borderTopLeftRadius) || 0;
		shape = v.addShape(h, { kind: "body", radius, glow, swell: false, press: false });
		view.value = v;
		releaseGlass = () => {
			view.value = null;
			shape = null;
			v.detach();
		};
		onCleanup(detachGlass);
	},
	{ flush: "post" }
);

onBeforeUnmount(detachGlass);

watch(
	[view, () => tone, () => backdrop, reduced],
	([v, nextTone, nextBackdrop, isReduced]) => {
		v?.update({ tone: nextTone, backdrop: nextBackdrop, reducedMotion: isReduced });
	},
	{ flush: "post" }
);

watch(
	() => glow,
	(g) => shape?.update({ glow: g }),
	{ flush: "post" }
);
</script>

<template>
	<template v-if="mounted">
		<Portal>
			<div
				class="fancy-smoked-dialog-scrim"
				:data-state="leaving ? 'closing' : 'open'"
				aria-hidden="true"
			></div>
			<div
				ref="panel"
				v-bind="$attrs"
				:id="ctx.contentId"
				:role="ctx.alert ? 'alertdialog' : 'dialog'"
				aria-modal="true"
				:aria-labelledby="ctx.titled ? ctx.titleId : undefined"
				:aria-describedby="ctx.described ? ctx.descriptionId : undefined"
				tabindex="-1"
				class="fancy-smoked-dialog-panel"
				:data-state="leaving ? 'closing' : 'open'"
				:inert="leaving || undefined"
			>
				<div
					ref="host"
					:class="
						cn(
							'fancy-smoked-dialog relative isolate w-[calc(100vw-2rem)] max-w-md rounded-[28px]',
							className
						)
					"
					data-glass-host=""
					:data-glass-tone="tone === 'auto' ? undefined : tone"
				>
					<canvas
						ref="canvas"
						class="fancy-smoked-dialog-canvas"
						aria-hidden="true"
						data-glass-canvas=""
					></canvas>
					<div ref="inner" class="fancy-smoked-dialog-inner">
						<slot />
					</div>
				</div>
			</div>
		</Portal>
	</template>
</template>

<style scoped>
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
