/**
 * Pure state machine and droplet timeline behind SmokedActionButton, shared
 * byte for byte by the Svelte, React and Vue ports. No framework, no timers,
 * no DOM: the wrappers translate "a click", "the promise settled", "the
 * droplet finished melting" and "the result has been shown long enough" into
 * calls, and turn a timeline frame into the droplet's glass shape.
 *
 * The machine
 *
 *   idle ──press──▶ pending ──settle──▶ settling ──melted──▶ success | error ──expire──▶ idle
 *
 * - `pending`: the action runs; the droplet detaches and hovers. Presses are refused.
 * - `settling`: the promise is done; the droplet melts back. Presses are still refused.
 * - `success` / `error`: the outcome shows (label + announcement) until `expire`.
 *   A press here starts a new attempt (a retry after an error).
 *
 * Every press and every cancel bumps `ticket`; a settle, melt or expiry that
 * names an older ticket changes nothing. That one rule covers a promise that
 * outlives an unmount and a timer armed for an attempt that is already over.
 */

export type ActionPhase = "idle" | "pending" | "settling" | "success" | "error";
export type ActionOutcome = "success" | "error";

export interface ActionState {
	readonly phase: ActionPhase;
	/** Identifies the current attempt; bumped by every press and cancel. */
	readonly ticket: number;
	/** How the attempt ended, from `settle` on. */
	readonly outcome: ActionOutcome | null;
}

export function createActionState(): ActionState {
	return { phase: "idle", ticket: 0, outcome: null };
}

/** True while presses are refused: from the click until the droplet is back. */
export function isBusy(state: ActionState): boolean {
	return state.phase === "pending" || state.phase === "settling";
}

/** A user activation. Returns the pending state and its ticket, or null while busy. */
export function press(state: ActionState): { state: ActionState; ticket: number } | null {
	if (isBusy(state)) return null;
	const ticket = state.ticket + 1;
	return { state: { phase: "pending", ticket, outcome: null }, ticket };
}

/** The action of attempt `ticket` finished. A stale ticket changes nothing. */
export function settle(state: ActionState, ticket: number, ok: boolean): ActionState {
	if (state.phase !== "pending" || state.ticket !== ticket) return state;
	return { phase: "settling", ticket, outcome: ok ? "success" : "error" };
}

/** The droplet is back in the body: the outcome shows. */
export function melted(state: ActionState, ticket: number): ActionState {
	if (state.phase !== "settling" || state.ticket !== ticket || !state.outcome) return state;
	return { phase: state.outcome, ticket, outcome: state.outcome };
}

/** The outcome has been shown for `resetAfter`: back to idle. */
export function expire(state: ActionState, ticket: number): ActionState {
	if ((state.phase !== "success" && state.phase !== "error") || state.ticket !== ticket) {
		return state;
	}
	return { phase: "idle", ticket, outcome: null };
}

/** Unmount: nothing in flight may write anything afterwards. */
export function cancel(state: ActionState): ActionState {
	return { phase: "idle", ticket: state.ticket + 1, outcome: null };
}

export interface ActionLabels {
	/** Visible while the action runs; unset keeps the button's own label. */
	pending?: string;
	success: string;
	error: string;
}

/**
 * Which label cell is visible: `"label"` is the button's own children.
 * `pending` falls back to the label when no pending text is given.
 */
export function visibleLabel(
	state: ActionState,
	labels: ActionLabels
): "label" | "pending" | "success" | "error" {
	if (state.phase === "success" || state.phase === "error") return state.phase;
	if (isBusy(state) && labels.pending) return "pending";
	return "label";
}

/** The live-region text: the pending text while busy, then the outcome. */
export function announcement(state: ActionState, labels: ActionLabels): string {
	if (state.phase === "success") return labels.success;
	if (state.phase === "error") return labels.error;
	if (isBusy(state)) return labels.pending ?? "";
	return "";
}

/** A value `await` would wait for. Anything else counts as done at once. */
export function isThenable(value: unknown): value is PromiseLike<unknown> {
	return (
		value !== null &&
		(typeof value === "object" || typeof value === "function") &&
		typeof (value as { then?: unknown }).then === "function"
	);
}

// ---- droplet timeline ----------------------------------------------------------------

export type ActionSize = "sm" | "md" | "lg";

/**
 * Droplet radius and the gap it keeps from the body once docked, CSS px.
 * The room the host reserves beside the button is `gap + 2 × radius`
 * (DROPLET_ROOM); the wrapper's CSS repeats those numbers.
 */
export const DROPLET: Readonly<Record<ActionSize, { radius: number; gap: number }>> = {
	sm: { radius: 11, gap: 6 },
	md: { radius: 13, gap: 7 },
	lg: { radius: 16, gap: 8 },
};

export function dropletRoom(size: ActionSize): number {
	const d = DROPLET[size];
	return d.gap + 2 * d.radius;
}

/** Leaving the body, ms. */
export const DETACH_MS = 560;
/** Melting back, ms. */
export const MELT_MS = 460;
/** One slow bob while docked, ms. */
export const BOB_MS = 1800;
/** Smooth-union radius while the droplet is joined (the neck), CSS px. */
export const UNION_JOINED = 20;
/** Smooth-union radius once it has let go: under the gap, so the neck is gone. */
export const UNION_APART = 1.5;
/** Vertical bob while docked, CSS px. */
const BOB = 1.6;
/** Stretch along the travel at mid-flight: 0.22 = 22 % longer, a third of that thinner. */
const STRETCH = 0.22;
/** The light held in the droplet while it waits, and how much it breathes. */
const LIGHT = 0.34;
const LIGHT_BREATH = 0.1;

export interface Box {
	x: number;
	y: number;
	width: number;
	height: number;
}

/** Where the droplet starts (over the icon, inside the body) and where it docks. */
export interface DropletLayout {
	fromX: number;
	fromY: number;
	fromR: number;
	toX: number;
	toY: number;
	toR: number;
}

/** One frame of the droplet: centre, half-sizes, the view's union radius, its held light. */
export interface DropletFrame {
	x: number;
	y: number;
	hw: number;
	hh: number;
	union: number;
	light: number;
}

/**
 * `body` and `icon` in host-local CSS px. The droplet starts as a bead around
 * the icon and docks `gap` px past the end of the body, centred on it. `dir`
 * is 1 left-to-right, -1 right-to-left (it leaves from the trailing end).
 */
export function dropletLayout(
	body: Box,
	icon: Box,
	size: ActionSize,
	dir: 1 | -1 = 1
): DropletLayout {
	const { radius, gap } = DROPLET[size];
	const end = dir === 1 ? body.x + body.width : body.x;
	return {
		fromX: icon.x + icon.width / 2,
		fromY: icon.y + icon.height / 2,
		fromR: Math.max(icon.width, icon.height) / 2 + 2,
		toX: end + dir * (gap + radius),
		toY: body.y + body.height / 2,
		toR: radius,
	};
}

const clamp01 = (t: number) => Math.min(Math.max(Number.isFinite(t) ? t : 1, 0), 1);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, t: number) => {
	const k = clamp01((t - a) / (b - a));
	return k * k * (3 - 2 * k);
};
/** Slow start (surface tension), quick release, a short settle past the mark. */
function easeLeave(t: number): number {
	const k = clamp01(t);
	const c = 1.4;
	const u = k - 1;
	// ease-in-out cubic blended into ease-out-back over the second half
	const inOut = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
	const back = 1 + (c + 1) * u * u * u + c * u * u;
	return mix(inOut, back, smooth(0.35, 0.9, k));
}

/** Leaving: `p` 0..1 over DETACH_MS. The neck holds, thins, then lets go. */
export function detachFrame(L: DropletLayout, p: number): DropletFrame {
	const t = clamp01(p);
	const e = easeLeave(t);
	const r = mix(L.fromR, L.toR, smooth(0, 0.7, t));
	const s = Math.sin(Math.PI * Math.min(e, 1)) * STRETCH;
	return {
		x: mix(L.fromX, L.toX, e),
		y: mix(L.fromY, L.toY, t),
		hw: r * (1 + s),
		hh: r * (1 - s / 3),
		union: mix(UNION_JOINED, UNION_APART, smooth(0.45, 0.92, t)),
		light: LIGHT * smooth(0.55, 1, t),
	};
}

/** Docked and waiting: `ms` since it docked. A slow bob and a breathing light. */
export function hoverFrame(L: DropletLayout, ms: number): DropletFrame {
	const a = (2 * Math.PI * (Number.isFinite(ms) ? ms : 0)) / BOB_MS;
	const breathe = 1 + 0.035 * Math.sin(a + Math.PI / 2);
	return {
		x: L.toX,
		y: L.toY - BOB * Math.sin(a),
		hw: L.toR * breathe,
		hh: L.toR * (2 - breathe),
		union: UNION_APART,
		light: LIGHT + LIGHT_BREATH * Math.sin(a + Math.PI / 2),
	};
}

/**
 * Melting back: `p` 0..1 over MELT_MS, from wherever the droplet was (`from`,
 * which may still be mid-detach). It accelerates into the body, the neck forms
 * again as it gets close, and it ends as the bead it started as.
 */
export function meltFrame(L: DropletLayout, p: number, from: DropletFrame): DropletFrame {
	const t = clamp01(p);
	const e = t * t * (2.2 - 1.2 * t); // ease-in, arriving with some speed
	const s = Math.sin(Math.PI * t) * STRETCH * 0.7;
	const r = mix((from.hw + from.hh) / 2, L.fromR, smooth(0.2, 1, t));
	return {
		x: mix(from.x, L.fromX, e),
		y: mix(from.y, L.fromY, e),
		hw: r * (1 + s),
		hh: r * (1 - s / 3),
		union: mix(from.union, UNION_JOINED, smooth(0, 0.5, t)),
		light: from.light * (1 - smooth(0.3, 1, t)),
	};
}

/** The frame as a shape box (host-local CSS px) and its radius. */
export function dropletRect(f: DropletFrame): { rect: Box; radius: number } {
	return {
		rect: { x: f.x - f.hw, y: f.y - f.hh, width: 2 * f.hw, height: 2 * f.hh },
		radius: Math.min(f.hw, f.hh),
	};
}
