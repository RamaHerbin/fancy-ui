<script lang="ts">
import type { ButtonHTMLAttributes, HTMLAttributes } from "vue";
import type { GlassTone } from "../../internals/glass/glass-engine.js";
import type { ActionPhase, ActionSize } from "./smoked-action-button-core.js";

export type SmokedActionButtonSize = ActionSize;
export type SmokedActionButtonPhase = ActionPhase;

export interface SmokedActionButtonProps {
	/**
	 * The action. Return a promise to keep the button busy until it settles: resolve shows
	 * `successLabel`, reject (or throw) shows `errorLabel`. Anything else counts as done at once.
	 */
	onAction?: () => unknown;
	/** Visible while the action runs. Unset keeps the label. */
	pendingLabel?: string;
	/** Shown and announced after the action resolves. */
	successLabel?: string;
	/** Shown and announced (assertively) after it rejects. */
	errorLabel?: string;
	/** How long the outcome shows before the button returns to idle, ms. */
	resetAfter?: number;
	/** Light colour: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
	glow?: string;
	/**
	 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
	 * `"auto"`: picked from what is behind the glass, again when the theme changes.
	 */
	tone?: GlassTone;
	/** Height (36 / 44 / 56 px), padding and type size. */
	size?: SmokedActionButtonSize;
	/** Native disabled. */
	disabled?: boolean;
	/** Native `type` of the `<button>`. */
	type?: ButtonHTMLAttributes["type"];
	/** Fires on an activation that starts the action, after `onAction`. Never while busy. `@click` reaches it. */
	onClick?: ((event: MouseEvent) => void) | ((event: MouseEvent) => void)[];
	/** Additional CSS classes, on the outer element (layout: margins, width). */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import {
	computed,
	onBeforeUnmount,
	onMounted,
	shallowRef,
	useAttrs,
	useTemplateRef,
	watch,
} from "vue";
import { callListener } from "../../internals/call-listener.js";
import { cn } from "../../utils.js";
import { useMediaQuery, useReducedMotion } from "../../internals/motion/use-media-query.js";
import {
	attachGlass,
	GLASS_UNION_RADIUS,
	type GlassShape,
	type GlassView,
} from "../../internals/glass/glass-engine.js";
import {
	announcement,
	cancel,
	createActionState,
	DETACH_MS,
	detachFrame,
	dropletLayout,
	dropletRect,
	expire,
	hoverFrame,
	isBusy,
	isThenable,
	melted,
	meltFrame,
	MELT_MS,
	press,
	settle,
	visibleLabel,
	type DropletFrame,
	type DropletLayout,
} from "./smoked-action-button-core.js";

defineOptions({ name: "SmokedActionButton", inheritAttrs: false });

const {
	onAction,
	pendingLabel,
	successLabel = "Done",
	errorLabel = "Failed",
	resetAfter = 1800,
	glow = "violet",
	tone = "auto",
	size = "md",
	disabled = false,
	type = "button",
	onClick,
	class: className = "",
} = defineProps<SmokedActionButtonProps>();

defineSlots<{ default?: () => unknown; icon?: () => unknown }>();

const attrs = useAttrs();

const hostRef = useTemplateRef<HTMLSpanElement>("host");
const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas");
const innerRef = useTemplateRef<HTMLSpanElement>("inner");
const iconRef = useTemplateRef<HTMLSpanElement>("icon");
const buttonRef = useTemplateRef<HTMLButtonElement>("button");

defineExpose({ ref: buttonRef });

// Shallow refs: the engine objects hold DOM nodes and GL state, never made reactive.
const view = shallowRef<GlassView | null>(null);
const body = shallowRef<GlassShape | null>(null);

const reducedMotion = useReducedMotion();
// Forced colours hide the canvas: no droplet to draw, so the icon stays put.
const forcedColors = useMediaQuery("(forced-colors: active)");

// The machine's snapshot, replaced wholesale.
const core = shallowRef(createActionState());
const busy = computed(() => isBusy(core.value));
const labels = computed(() => ({
	pending: pendingLabel,
	success: successLabel,
	error: errorLabel,
}));
const shown = computed(() => visibleLabel(core.value, labels.value));
const live = computed(() => announcement(core.value, labels.value));
/** Outcome hues: the glass answers in green or amber, then returns to `glow`. */
const tint = computed(() =>
	core.value.phase === "success" ? "green" : core.value.phase === "error" ? "amber" : glow
);

// One view on the outer element; the button is the body shape. The outer
// element reserves room beside the button (padding cancelled by a negative
// margin, so the layout does not move) where the droplet docks.
onMounted(() => {
	const host = hostRef.value;
	const canvas = canvasRef.value;
	const inner = innerRef.value;
	const button = buttonRef.value;
	if (!button || !host || !canvas || !inner) return;
	const v = attachGlass({
		tone,
		host,
		canvas,
		inner,
		backdrop: "none",
		reducedMotion: reducedMotion.value,
	});
	if (!v) return;
	const radius = parseFloat(getComputedStyle(button).borderTopLeftRadius) || 0;
	body.value = v.addShape(button, {
		kind: "body",
		radius,
		glow,
		swell: !disabled,
		pull: false,
		press: !disabled,
	});
	view.value = v;
});

watch(
	[view, () => tone, reducedMotion],
	([v, nextTone, reduced]) => {
		v?.update({ tone: nextTone, reducedMotion: reduced });
	},
	{ flush: "post" }
);

// Under reduced motion there is no droplet: the glass holds a still light
// while the action runs instead.
watch(
	[body, tint, () => disabled, busy, reducedMotion],
	([s, nextTint, nextDisabled, nextBusy, reduced]) => {
		s?.update({
			glow: nextTint,
			swell: !nextDisabled,
			press: !nextDisabled && !nextBusy,
			band: nextBusy && reduced ? 0.3 : 0,
		});
	},
	{ flush: "post" }
);

// ---- the droplet --------------------------------------------------------------------

let drop: GlassShape | null = null;
let layout: DropletLayout | null = null;
let stage: "detach" | "hover" | "melt" | null = null;
let stageAt = 0;
let meltQueued = false;
let meltFrom: DropletFrame | null = null;
let frame: DropletFrame | null = null;
let raf = 0;

function measure(button: HTMLButtonElement, host: HTMLSpanElement, iconEl: HTMLSpanElement) {
	const b = {
		x: button.offsetLeft,
		y: button.offsetTop,
		width: button.offsetWidth,
		height: button.offsetHeight,
	};
	const i = {
		x: b.x + iconEl.offsetLeft,
		y: b.y + iconEl.offsetTop,
		width: iconEl.offsetWidth,
		height: iconEl.offsetHeight,
	};
	const rtl = getComputedStyle(host).direction === "rtl";
	return dropletLayout(b, i, size, rtl ? -1 : 1);
}

function apply(f: DropletFrame): void {
	const iconEl = iconRef.value;
	if (!drop || !layout || !view.value || !iconEl) return;
	const { rect, radius } = dropletRect(f);
	drop.update({ rect, radius, band: f.light });
	view.value.update({ union: f.union });
	iconEl.style.transform = `translate3d(${(f.x - layout.fromX).toFixed(2)}px, ${(f.y - layout.fromY).toFixed(2)}px, 0)`;
}

function step(now: number): void {
	raf = 0;
	if (!stage || !layout) return;
	let f: DropletFrame;
	if (stage === "detach") {
		const p = (now - stageAt) / DETACH_MS;
		f = detachFrame(layout, p);
		if (p >= 1) {
			stageAt = now;
			if (meltQueued) {
				stage = "melt";
				meltFrom = f;
			} else stage = "hover";
		}
	} else if (stage === "hover") {
		f = hoverFrame(layout, now - stageAt);
	} else {
		const p = (now - stageAt) / MELT_MS;
		f = meltFrame(layout, p, meltFrom!);
		if (p >= 1) {
			frame = f;
			stopDroplet();
			land();
			return;
		}
	}
	frame = f;
	apply(f);
	raf = requestAnimationFrame(step);
}

/** Detach the droplet, when there is glass to draw it and motion is welcome. */
function startDroplet(): void {
	const button = buttonRef.value;
	const host = hostRef.value;
	const iconEl = iconRef.value;
	const v = view.value;
	if (!v || !button || !host || !iconEl || reducedMotion.value || forcedColors.value || drop)
		return;
	layout = measure(button, host, iconEl);
	const f = detachFrame(layout, 0);
	const { rect, radius } = dropletRect(f);
	drop = v.addShape(null, {
		kind: "body",
		rect,
		radius,
		glow,
		swell: false,
		pull: false,
		press: false,
		band: 0,
		layoutFrequency: 16,
		layoutDamping: 0.75,
	});
	stage = "detach";
	stageAt = performance.now();
	meltQueued = false;
	apply(f);
	raf = requestAnimationFrame(step);
}

/** The action settled: melt back, or land at once when there is no droplet. */
function startMelt(): void {
	if (stage === "detach") meltQueued = true;
	else if (stage === "hover" && frame) {
		stage = "melt";
		meltFrom = frame;
		stageAt = performance.now();
	} else land();
}

function stopDroplet(): void {
	if (raf) cancelAnimationFrame(raf);
	raf = 0;
	stage = null;
	meltQueued = false;
	drop?.remove();
	drop = null;
	view.value?.update({ union: GLASS_UNION_RADIUS });
	if (iconRef.value) iconRef.value.style.transform = "";
}

function land(): void {
	core.value = melted(core.value, core.value.ticket);
}

// ---- the action --------------------------------------------------------------------

let alive = true;

onBeforeUnmount(() => {
	alive = false;
	core.value = cancel(core.value);
	stopDroplet();
	const v = view.value;
	view.value = null;
	body.value = null;
	v?.detach();
});

function finish(ticket: number, ok: boolean): void {
	// Unmounted, or superseded: nothing may be written any more.
	if (!alive) return;
	const next = settle(core.value, ticket, ok);
	if (next === core.value) return;
	core.value = next;
	startMelt();
}

function handleClick(event: MouseEvent): void {
	// A synthetic click reaches a disabled button's listeners: refuse it too.
	if (disabled) return;
	const started = press(core.value);
	if (!started) {
		// Busy: the click is swallowed, never queued. The button keeps focus.
		event.preventDefault();
		return;
	}
	core.value = started.state;
	const ticket = started.ticket;
	startDroplet();
	let result: unknown;
	try {
		result = onAction?.();
	} catch {
		finish(ticket, false);
		callListener(onClick, event);
		return;
	}
	if (isThenable(result)) {
		result.then(
			() => finish(ticket, true),
			() => finish(ticket, false)
		);
	} else finish(ticket, true);
	callListener(onClick, event);
}

// The outcome lights the glass once in its hue, then the light fades.
watch(
	[body, () => core.value.phase],
	([s, phase], _old, onCleanup) => {
		if (!s || (phase !== "success" && phase !== "error")) return;
		s.press();
		const timer = setTimeout(() => s.release(), 260);
		onCleanup(() => {
			clearTimeout(timer);
			s.release();
		});
	},
	{ flush: "post" }
);

// The outcome window. Keyed on the ticket, so a stale timer never ends a newer attempt.
watch(
	[() => core.value.phase, () => core.value.ticket, () => resetAfter],
	([phase, armed, after], _old, onCleanup) => {
		if (phase !== "success" && phase !== "error") return;
		const timer = setTimeout(
			() => {
				core.value = expire(core.value, armed);
			},
			after > 0 ? after : 1
		);
		onCleanup(() => clearTimeout(timer));
	},
	{ flush: "post" }
);

const SIZES: Record<SmokedActionButtonSize, string> = {
	sm: "h-9 ps-4 pe-3.5 text-[13px] gap-2",
	md: "h-11 ps-6 pe-5 text-sm gap-2.5",
	lg: "h-14 ps-8 pe-7 text-base gap-3",
};

// Attributes the consumer passed go on the button, minus click listeners (they
// run once, through `handleClick`, so the busy and disabled guards cannot be
// bypassed). A plain function: the `useAttrs()` proxy only tracks on a GET.
function buttonAttrs(): Record<string, unknown> {
	return Object.fromEntries(Object.entries(attrs).filter(([key]) => !/^onClick/.test(key)));
}
</script>

<template>
	<span
		ref="host"
		:class="cn('fancy-smoked-action relative isolate inline-flex align-middle', className)"
		data-glass-host=""
		:data-glass-tone="tone === 'auto' ? undefined : tone"
		:data-size="size"
		:data-state="core.phase"
	>
		<canvas
			ref="canvas"
			class="fancy-smoked-action-canvas"
			aria-hidden="true"
			data-glass-canvas=""
		></canvas>
		<span ref="inner" class="fancy-smoked-action-inner">
			<button
				ref="button"
				:type="type"
				v-bind="buttonAttrs()"
				:class="
					cn(
						'fancy-smoked-action-button relative inline-flex cursor-pointer items-center justify-center rounded-full font-medium tracking-tight whitespace-nowrap select-none',
						SIZES[size],
						busy && 'cursor-default'
					)
				"
				:disabled="disabled"
				:aria-busy="busy ? 'true' : undefined"
				:data-state="core.phase"
				@click="handleClick"
			>
				<!-- Every label sits in one grid cell: the button is as wide as the
				     widest and never changes width when the text swaps. -->
				<span class="fancy-smoked-action-labels">
					<span data-cell="label" :aria-hidden="shown === 'label' ? undefined : 'true'"
						><slot
					/></span>
					<span
						v-if="pendingLabel"
						data-cell="pending"
						:aria-hidden="shown === 'pending' ? undefined : 'true'"
						>{{ pendingLabel }}</span
					>
					<span data-cell="success" :aria-hidden="shown === 'success' ? undefined : 'true'">{{
						successLabel
					}}</span>
					<span data-cell="error" :aria-hidden="shown === 'error' ? undefined : 'true'">{{
						errorLabel
					}}</span>
				</span>
				<span ref="icon" class="fancy-smoked-action-icon" aria-hidden="true">
					<slot name="icon">
						<svg
							class="fancy-smoked-action-arrow"
							viewBox="0 0 16 16"
							fill="none"
							stroke="currentColor"
							stroke-width="1.6"
							stroke-linecap="round"
							stroke-linejoin="round"
						>
							<path d="M3.5 8h9M9 4.5 12.5 8 9 11.5" />
						</svg>
					</slot>
				</span>
			</button>
		</span>
		<span
			class="fancy-smoked-action-status"
			role="status"
			:aria-live="core.phase === 'error' ? 'assertive' : 'polite'"
			>{{ live }}</span
		>
	</span>
</template>

<style scoped>
/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
   sets its color-scheme, so they follow the tone the engine resolved; before
   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
.fancy-smoked-action {
	--sg-edge-16: light-dark(rgb(23 23 28 / 0.14), rgb(242 241 236 / 0.16));
	--sg-edge-top-20: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.2));
	--sg-halo-55: light-dark(rgb(255 255 255 / 0.72), rgb(16 16 20 / 0.55));
	--sg-ink: light-dark(#17171c, #f2f1ec);
	--sg-ring: light-dark(#17171c, #f2f1ec);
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

.fancy-smoked-action {
	/* Room for the docked droplet (DROPLET in the core: gap + 2 × radius),
	   given back by the margin so nothing around the button moves. */
	--fancy-smoked-action-room: 33px;
	padding-inline-end: var(--fancy-smoked-action-room);
	margin-inline-end: calc(-1 * var(--fancy-smoked-action-room));
	pointer-events: none;
}

.fancy-smoked-action[data-size="sm"] {
	--fancy-smoked-action-room: 28px;
}

.fancy-smoked-action[data-size="lg"] {
	--fancy-smoked-action-room: 40px;
}

.fancy-smoked-action-canvas {
	position: absolute;
	inset: -24px;
	width: calc(100% + 48px);
	height: calc(100% + 48px);
	z-index: -1;
	pointer-events: none;
}

.fancy-smoked-action-inner {
	display: inline-flex;
	flex: 1;
	transform-origin: center;
}

.fancy-smoked-action-button {
	flex: 1;
	color: var(--sg-ink);
	border: 0;
	background: transparent;
	pointer-events: auto;
	-webkit-tap-highlight-color: transparent;
	touch-action: manipulation;
}

.fancy-smoked-action-labels {
	display: inline-grid;
}

.fancy-smoked-action-labels > span {
	grid-area: 1 / 1;
	text-align: center;
}

.fancy-smoked-action-labels > [aria-hidden="true"] {
	visibility: hidden;
}

.fancy-smoked-action-icon {
	display: inline-flex;
	flex: none;
	width: 1.15em;
	height: 1.15em;
	will-change: transform;
}

.fancy-smoked-action-icon :deep(svg) {
	width: 100%;
	height: 100%;
}

/* The default arrow points the way the droplet leaves. */
.fancy-smoked-action-icon:dir(rtl) > .fancy-smoked-action-arrow {
	transform: scaleX(-1);
}

.fancy-smoked-action-status {
	position: absolute;
	width: 1px;
	height: 1px;
	overflow: hidden;
	clip-path: inset(50%);
	white-space: nowrap;
}

.fancy-smoked-action-button:disabled {
	cursor: default;
	opacity: 0.45;
}

/* The focus ring sits on the real button: an ivory line with a dark halo. */
.fancy-smoked-action-button:focus-visible {
	outline: 2px solid var(--sg-ring);
	outline-offset: 3px;
	box-shadow: 0 0 0 6px var(--sg-halo-55);
}

/* CSS glass: on the server, before the first frame, and without WebGL2. */
.fancy-smoked-action:not([data-glass="on"]) .fancy-smoked-action-button {
	background: linear-gradient(180deg, var(--sg-sheen-07), transparent 45%), var(--sg-surface-84);
	box-shadow:
		inset 0 1px 0 var(--sg-edge-top-20),
		inset 0 0 0 1px var(--sg-edge-16),
		0 8px 20px -8px var(--sg-shadow-50);
	-webkit-backdrop-filter: blur(12px) saturate(140%);
	backdrop-filter: blur(12px) saturate(140%);
}

/* The fallback shadow would replace the focus halo: put it back. */
.fancy-smoked-action:not([data-glass="on"]) .fancy-smoked-action-button:focus-visible {
	box-shadow:
		inset 0 1px 0 var(--sg-edge-top-20),
		inset 0 0 0 1px var(--sg-edge-16),
		0 0 0 6px var(--sg-halo-55);
}

.fancy-smoked-action:not([data-glass="on"]) .fancy-smoked-action-canvas {
	visibility: hidden;
}

/* Without the glass droplet, the icon breathes while the action runs. */
.fancy-smoked-action:not([data-glass="on"])[data-state="pending"] .fancy-smoked-action-icon {
	opacity: 0.5;
}

@media (prefers-reduced-motion: no-preference) {
	.fancy-smoked-action:not([data-glass="on"])[data-state="pending"] .fancy-smoked-action-icon {
		animation: fancy-smoked-action-breathe 1.2s ease-in-out infinite alternate;
	}
}

@keyframes fancy-smoked-action-breathe {
	from {
		opacity: 1;
	}
	to {
		opacity: 0.35;
	}
}

@media (forced-colors: active) {
	.fancy-smoked-action-canvas {
		display: none;
	}

	.fancy-smoked-action-button,
	.fancy-smoked-action:not([data-glass="on"]) .fancy-smoked-action-button {
		background: ButtonFace;
		color: ButtonText;
		border: 1px solid ButtonText;
		box-shadow: none;
		backdrop-filter: none;
	}

	.fancy-smoked-action-button:focus-visible {
		outline-color: Highlight;
	}
}
</style>
