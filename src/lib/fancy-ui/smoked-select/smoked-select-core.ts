/**
 * Pure logic for SmokedSelect: the list's size and side, and the timeline of
 * the glass that swells out of the button.
 *
 * The list pours out of the button on a neck. A seed of glass inside the
 * button drops past its final place, stretching the smooth union between the
 * two bodies into a neck; at the far end of the stretch the neck lets go (the
 * union radius falls on its own spring) and the list recoils to its place as
 * a body of its own, just clear of the button. Closing runs the other way:
 * the neck forms again and draws the list back in.
 *
 * Every frame is a closed-form function of the time since the open or the
 * close, so the timeline is deterministic and testable. No DOM, no
 * framework, no glass engine: the wrapper measures the button and the list
 * and hands plain numbers in. Byte-identical in the three framework trees.
 */

export interface SmokedSelectOption {
	value: string;
	label: string;
	disabled?: boolean;
}

export interface SmokedSelectBox {
	x: number;
	y: number;
	width: number;
	height: number;
}

export type SmokedSelectSide = "bottom" | "top";
export type SmokedSelectAlign = "start" | "center" | "end";

/** Height of one option row, CSS px. */
export const SMOKED_SELECT_ROW = 36;
/** Padding inside the list, around the rows, CSS px. */
export const SMOKED_SELECT_PAD = 6;
/** Tallest the list grows before it scrolls, CSS px. */
export const SMOKED_SELECT_MAX_HEIGHT = 288;
/** Space between the button and the list at rest, CSS px (the CSS gap matches it). */
export const SMOKED_SELECT_GAP = 10;
/** Distance kept from the viewport edge when choosing a side, CSS px. */
export const SMOKED_SELECT_VIEWPORT_MARGIN = 8;
/** Margin between the active-option lens and the list's top and bottom, CSS px. */
export const SMOKED_SELECT_LENS_INSET = 4;

/** Union radius while the list hangs on its neck, CSS px. */
export const SMOKED_SELECT_NECK_UNION = 34;
/**
 * Union radius once the list has let go, CSS px. A smooth union bridges a gap
 * narrower than half its radius, so this stays well under 2 × the gap.
 */
export const SMOKED_SELECT_REST_UNION = 4;
/** How far past its place the list stretches the neck before it lets go, CSS px. */
export const SMOKED_SELECT_STRETCH = 14;
/** How deep inside the button the seed of glass starts, CSS px. */
export const SMOKED_SELECT_SEED_DEPTH = 12;
/** Height of the seed, CSS px. */
export const SMOKED_SELECT_SEED_HEIGHT = 6;
/** Width of the seed, as a share of the narrower of button and list. */
export const SMOKED_SELECT_SEED_SHARE = 0.36;

/** The pour: frequency (Hz) and damping ratio of the drop out of the button. */
export const SMOKED_SELECT_POUR_FREQUENCY = 2.4;
export const SMOKED_SELECT_POUR_DAMPING = 0.82;
/** Share of the pour reached when the neck lets go. */
export const SMOKED_SELECT_SNAP_AT = 0.9;
/** The recoil to rest after the neck lets go: quick, with a small bounce. */
export const SMOKED_SELECT_RECOIL_FREQUENCY = 3.6;
export const SMOKED_SELECT_RECOIL_DAMPING = 0.52;
/** The union radius falling once the neck lets go: faster than the recoil, so it reads as a snap. */
export const SMOKED_SELECT_SNAP_FREQUENCY = 6;
export const SMOKED_SELECT_SNAP_DAMPING = 0.7;
/** The retract into the button: critically damped, no bounce. */
export const SMOKED_SELECT_RETRACT_FREQUENCY = 3.4;
/** Longest the list stays mounted while the glass retracts, ms. */
export const SMOKED_SELECT_RETRACT_MS = 360;
/** Active-option lens: quick and nearly critically damped, it follows the keys. */
export const SMOKED_SELECT_LENS_FREQUENCY = 4.6;
export const SMOKED_SELECT_LENS_DAMPING = 0.86;

/** A spring counts as settled once it stays this close to its target. */
const SETTLE_EPSILON = 0.002;

function mix(a: number, b: number, t: number): number {
	return a + (b - a) * t;
}

function smoothstep(a: number, b: number, x: number): number {
	const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
	return t * t * (3 - 2 * t);
}

/**
 * Step response of a damped spring released at rest from 0 toward 1, after
 * `t` seconds: closed form, so any frame can be computed on its own.
 * `frequency` in Hz, `damping` as a ratio (1 = critical).
 */
export function smokedSelectSpring(t: number, frequency: number, damping: number): number {
	if (!(t > 0)) return 0;
	const w = 2 * Math.PI * Math.max(frequency, 1e-3);
	const z = Math.max(damping, 0);
	if (Math.abs(z - 1) < 1e-6) return 1 - Math.exp(-w * t) * (1 + w * t);
	if (z < 1) {
		const wd = w * Math.sqrt(1 - z * z);
		return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
	}
	const r = Math.sqrt(z * z - 1);
	const s1 = -w * (z - r);
	const s2 = -w * (z + r);
	return 1 + (s2 * Math.exp(s1 * t) - s1 * Math.exp(s2 * t)) / (s1 - s2);
}

const settleCache = new Map<string, number>();

/** Seconds until the spring stays within SETTLE_EPSILON of its target (scanned, cached). */
export function smokedSelectSettleTime(frequency: number, damping: number): number {
	const key = `${frequency}:${damping}`;
	const known = settleCache.get(key);
	if (known !== undefined) return known;
	const step = 1 / 240;
	let last = 0;
	for (let t = 0; t <= 6; t += step) {
		if (Math.abs(1 - smokedSelectSpring(t, frequency, damping)) > SETTLE_EPSILON) last = t;
	}
	const settle = last + step;
	settleCache.set(key, settle);
	return settle;
}

/** Seconds until the pour first reaches `share` of its travel: when the neck lets go. */
export function smokedSelectSnapTime(
	frequency = SMOKED_SELECT_POUR_FREQUENCY,
	damping = SMOKED_SELECT_POUR_DAMPING,
	share = SMOKED_SELECT_SNAP_AT
): number {
	let lo = 0;
	let hi = 0;
	const step = 1 / 240;
	while (hi < 6 && smokedSelectSpring(hi, frequency, damping) < share) {
		lo = hi;
		hi += step;
	}
	for (let i = 0; i < 20; i++) {
		const mid = (lo + hi) / 2;
		if (smokedSelectSpring(mid, frequency, damping) < share) lo = mid;
		else hi = mid;
	}
	return hi;
}

/** Height of the list for `count` options: rows plus padding, capped at `maxHeight`. */
export function smokedSelectListHeight(
	count: number,
	maxHeight = SMOKED_SELECT_MAX_HEIGHT
): number {
	if (!(count > 0)) return 0;
	const h = 2 * SMOKED_SELECT_PAD + count * SMOKED_SELECT_ROW;
	return Math.max(Math.min(h, maxHeight), 0);
}

/** A vertical span in viewport px. */
export interface SmokedSelectSpan {
	top: number;
	bottom: number;
}

/**
 * Which side of the button the list opens on: the preferred side when it
 * fits, the other side when only that fits, otherwise the side with more room.
 *
 * `clip` is the span of the ancestors that clip their overflow (see
 * `smokedSelectClip`); the list is not portalled, so it is cut at their
 * edges. Room counts inside both the viewport and the clip. When neither side
 * fits there, a side the clip alone leaves room on wins: the page can still
 * scroll the list into view, but nothing brings back what a clipping box cuts
 * off (on a short phone viewport this is the usual case).
 */
export function smokedSelectSide(
	trigger: SmokedSelectSpan,
	viewportHeight: number,
	listHeight: number,
	preferred: SmokedSelectSide = "bottom",
	gap = SMOKED_SELECT_GAP,
	margin = SMOKED_SELECT_VIEWPORT_MARGIN,
	clip: SmokedSelectSpan | null = null
): SmokedSelectSide {
	const lo = clip ? Math.max(margin, clip.top) : margin;
	const hi = clip ? Math.min(viewportHeight - margin, clip.bottom) : viewportHeight - margin;
	const room = { bottom: hi - trigger.bottom - gap, top: trigger.top - gap - lo };
	const other: SmokedSelectSide = preferred === "bottom" ? "top" : "bottom";
	if (room[preferred] >= listHeight) return preferred;
	if (room[other] >= listHeight) return other;
	if (clip) {
		const inClip = {
			bottom: clip.bottom - trigger.bottom - gap,
			top: trigger.top - gap - clip.top,
		};
		if (inClip[preferred] >= listHeight) return preferred;
		if (inClip[other] >= listHeight) return other;
	}
	return room[other] > room[preferred] ? other : preferred;
}

/**
 * The span the list can paint in without being cut: the intersection of the
 * ancestors of `el` that clip their overflow (any `overflow-y` but
 * `visible`), in viewport px; `null` when none does.
 */
export function smokedSelectClip(el: Element | null | undefined): SmokedSelectSpan | null {
	if (!el || typeof getComputedStyle !== "function") return null;
	let top = -Infinity;
	let bottom = Infinity;
	const root = el.ownerDocument?.documentElement;
	for (
		let n = el.parentElement;
		n && n !== root && n !== el.ownerDocument?.body;
		n = n.parentElement
	) {
		if (getComputedStyle(n).overflowY === "visible") continue;
		const r = n.getBoundingClientRect();
		top = Math.max(top, r.top);
		bottom = Math.min(bottom, r.bottom);
	}
	return top === -Infinity && bottom === Infinity ? null : { top, bottom };
}

export interface SmokedSelectGeometry {
	/** The button's glass box, host-local CSS px. */
	trigger: SmokedSelectBox;
	/** The list's glass box at rest, host-local CSS px. */
	list: SmokedSelectBox;
	side: SmokedSelectSide;
}

/** The list, described from the button edge it pours out of. */
interface Span {
	/** Distance from the button edge to the list's near edge (negative: inside the button). */
	near: number;
	height: number;
	cx: number;
	width: number;
}

function edgeOf(g: SmokedSelectGeometry): number {
	return g.side === "bottom" ? g.trigger.y + g.trigger.height : g.trigger.y;
}

function spanOf(box: SmokedSelectBox, g: SmokedSelectGeometry): Span {
	const edge = edgeOf(g);
	const near = g.side === "bottom" ? box.y - edge : edge - (box.y + box.height);
	return { near, height: box.height, cx: box.x + box.width / 2, width: box.width };
}

function boxOf(s: Span, g: SmokedSelectGeometry): SmokedSelectBox {
	const edge = edgeOf(g);
	const h = Math.max(s.height, 0);
	const w = Math.max(s.width, 0);
	const y = g.side === "bottom" ? edge + s.near : edge - s.near - h;
	return { x: s.cx - w / 2, y, width: w, height: h };
}

/** The seed of glass the list grows from: small, inside the button, at its centre. */
export function smokedSelectSeed(g: SmokedSelectGeometry): SmokedSelectBox {
	const width = Math.max(
		Math.min(g.trigger.width, g.list.width) * SMOKED_SELECT_SEED_SHARE,
		Math.min(24, g.trigger.width)
	);
	return boxOf(
		{
			near: -SMOKED_SELECT_SEED_DEPTH,
			height: SMOKED_SELECT_SEED_HEIGHT,
			cx: g.trigger.x + g.trigger.width / 2,
			width,
		},
		g
	);
}

export interface SmokedSelectFrame {
	/** The list's glass box, host-local CSS px. */
	rect: SmokedSelectBox;
	/** The view's union radius, CSS px. */
	union: number;
	/** Opacity of the rows, 0..1: they surface as the glass fills under them. */
	reveal: number;
	/** The neck has let go. */
	snapped: boolean;
	/** Every spring has settled: the frame is the rest state. */
	done: boolean;
}

/** Total length of the pour, seconds. */
export function smokedSelectPourDuration(): number {
	const ts = smokedSelectSnapTime();
	return Math.max(
		smokedSelectSettleTime(SMOKED_SELECT_POUR_FREQUENCY, SMOKED_SELECT_POUR_DAMPING),
		ts + smokedSelectSettleTime(SMOKED_SELECT_RECOIL_FREQUENCY, SMOKED_SELECT_RECOIL_DAMPING),
		ts + smokedSelectSettleTime(SMOKED_SELECT_SNAP_FREQUENCY, SMOKED_SELECT_SNAP_DAMPING)
	);
}

/**
 * The list `t` seconds into opening. It drops from the seed toward a point
 * SMOKED_SELECT_STRETCH past its place, growing to full size, while the union
 * stays wide (the neck). Once the drop has covered SMOKED_SELECT_SNAP_AT of
 * its travel the neck lets go: the union falls on its own spring and the list
 * recoils to its place.
 */
export function smokedSelectPour(t: number, g: SmokedSelectGeometry): SmokedSelectFrame {
	const rest = spanOf(g.list, g);
	const seed = spanOf(smokedSelectSeed(g), g);
	if (t >= smokedSelectPourDuration()) {
		return {
			rect: { ...g.list },
			union: SMOKED_SELECT_REST_UNION,
			reveal: 1,
			snapped: true,
			done: true,
		};
	}
	const p = smokedSelectSpring(t, SMOKED_SELECT_POUR_FREQUENCY, SMOKED_SELECT_POUR_DAMPING);
	const grow = Math.min(p, 1);
	const ts = smokedSelectSnapTime();
	const stretched = mix(seed.near, rest.near + SMOKED_SELECT_STRETCH, p);
	const snapped = t >= ts;
	const recoil = snapped
		? smokedSelectSpring(t - ts, SMOKED_SELECT_RECOIL_FREQUENCY, SMOKED_SELECT_RECOIL_DAMPING)
		: 0;
	const fall = snapped
		? smokedSelectSpring(t - ts, SMOKED_SELECT_SNAP_FREQUENCY, SMOKED_SELECT_SNAP_DAMPING)
		: 0;
	const span: Span = {
		near: mix(stretched, rest.near, recoil),
		height: mix(seed.height, rest.height, grow),
		cx: mix(seed.cx, rest.cx, grow),
		width: mix(seed.width, rest.width, grow),
	};
	const union = Math.max(
		mix(SMOKED_SELECT_NECK_UNION, SMOKED_SELECT_REST_UNION, fall),
		SMOKED_SELECT_REST_UNION / 2
	);
	return { rect: boxOf(span, g), union, reveal: smoothstep(0.3, 0.9, grow), snapped, done: false };
}

/** Length of the retract, seconds. */
export function smokedSelectRetractDuration(): number {
	return Math.min(
		smokedSelectSettleTime(SMOKED_SELECT_RETRACT_FREQUENCY, 1),
		SMOKED_SELECT_RETRACT_MS / 1000
	);
}

/**
 * The list `t` seconds into closing, from where it was (`from`, with union
 * `fromUnion`) back into the seed. The neck forms again in the first third.
 */
export function smokedSelectRetract(
	t: number,
	g: SmokedSelectGeometry,
	from: SmokedSelectBox,
	fromUnion = SMOKED_SELECT_REST_UNION
): SmokedSelectFrame {
	const seed = smokedSelectSeed(g);
	const end = smokedSelectRetractDuration();
	if (t >= end) {
		return { rect: seed, union: SMOKED_SELECT_NECK_UNION, reveal: 0, snapped: false, done: true };
	}
	const c = smokedSelectSpring(t, SMOKED_SELECT_RETRACT_FREQUENCY, 1);
	const a = spanOf(from, g);
	const b = spanOf(seed, g);
	const span: Span = {
		near: mix(a.near, b.near, c),
		height: mix(a.height, b.height, c),
		cx: mix(a.cx, b.cx, c),
		width: mix(a.width, b.width, c),
	};
	const union = mix(fromUnion, SMOKED_SELECT_NECK_UNION, Math.min(1, c * 3));
	return {
		rect: boxOf(span, g),
		union,
		reveal: Math.max(1 - c * 2.5, 0),
		snapped: false,
		done: false,
	};
}

/**
 * Where the list's rows go while the glass under them moves: offsets that
 * keep them riding on the glass, and the insets of a clip that keeps them
 * inside it. All CSS px, relative to the list's box at rest.
 *
 * Rows hang from the near edge (the one on the neck), so the first options
 * arrive first and the list unrolls away from the button; across, they keep
 * to the edge text starts from (`rtl`: the right one), so a narrow glass
 * cuts the ends of the rows, never their first letters.
 */
export function smokedSelectRide(
	rect: SmokedSelectBox,
	rest: SmokedSelectBox,
	side: SmokedSelectSide,
	rtl = false
): { x: number; y: number; top: number; right: number; bottom: number; left: number } {
	const y = side === "bottom" ? rect.y - rest.y : rect.y + rect.height - (rest.y + rest.height);
	const x = rtl ? rect.x + rect.width - (rest.x + rest.width) : rect.x - rest.x;
	const x0 = rest.x + x;
	const y0 = rest.y + y;
	const clip = (n: number) => Math.max(n, 0);
	return {
		x,
		y,
		top: clip(rect.y - y0),
		bottom: clip(y0 + rest.height - (rect.y + rect.height)),
		left: clip(rect.x - x0),
		right: clip(x0 + rest.width - (rect.x + rect.width)),
	};
}

/**
 * The lens box for the active option, host-local: the row's box in the
 * scrolled list, clamped to the list's visible inside. Null when the row is
 * scrolled out of sight.
 */
export function smokedSelectLensRect(
	row: { x: number; y: number; width: number; height: number },
	list: SmokedSelectBox,
	scrollTop: number,
	inset = SMOKED_SELECT_LENS_INSET
): SmokedSelectBox | null {
	const top = list.y + inset;
	const bottom = list.y + list.height - inset;
	const y0 = Math.max(list.y + row.y - scrollTop, top);
	const y1 = Math.min(list.y + row.y - scrollTop + row.height, bottom);
	if (y1 - y0 < 4) return null;
	return { x: list.x + row.x, y: y0, width: row.width, height: y1 - y0 };
}
