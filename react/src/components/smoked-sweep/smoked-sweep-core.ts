/**
 * Pure timeline for smokedSweep: phases, easing, where each layer's edges are,
 * and colour parsing.
 *
 * The band is a stack of layers travelling one way across the viewport: up to
 * four thin sheets of light in the caller's colours, then the smoked-glass
 * slab on top. Positions are in *travel units*: 0 is the edge of the viewport
 * the band enters from, 1 the edge it leaves by. While covering, every
 * layer's leading edge runs from just before 0 to just past 1, the light
 * sheets a little ahead of the slab, so a fringe of colour runs before the
 * glass. Once the slab is across, the page is hidden: the caller swaps it.
 * While revealing, the trailing edges follow the same way, the slab first,
 * so the colours trail behind the glass as it leaves.
 *
 * No DOM, no framework. Byte-identical in the three trees.
 */

export type SweepDirection = "left" | "right" | "up" | "down";
export type SweepPhase = "idle" | "covering" | "covered" | "revealing";

/** The house glow hues, as the glass engine names them. */
export const SWEEP_HUES: Readonly<Record<string, string>> = Object.freeze({
	cyan: "#22d3ee",
	blue: "#3b6bff",
	violet: "#8b5cf6",
	magenta: "#e040fb",
	green: "#34d399",
	amber: "#f5b544",
});

export const SWEEP_DEFAULT_COLORS: readonly string[] = Object.freeze(["violet", "blue"]);
/** Most light layers under the slab. */
export const SWEEP_MAX_LAYERS = 4;
/** Cover + reveal, ms. */
export const SWEEP_DEFAULT_DURATION = 1200;
/** Shortest and longest accepted durations, ms. */
export const SWEEP_DURATION_RANGE = [240, 8000] as const;
/** Share of the duration spent covering; the rest reveals (a reveal reads better a touch slower). */
export const SWEEP_COVER_SHARE = 0.45;
/** The page stays covered at least this long after the swap, ms: one settled frame of glass. */
export const SWEEP_HOLD = 90;
/** Under reduced motion: fade in, and fade out, ms each. */
export const SWEEP_FADE = 180;
/** Edges travel from −margin to 1 + margin, so a slanted, bowed edge clears the viewport. */
export const SWEEP_MARGIN = 0.16;
/** How far behind one another the layers run, as a share of a phase. */
export const SWEEP_STAGGER = 0.04;
/** Slant of an edge across the viewport, travel units from one side to the other. */
export const SWEEP_TILT = 0.08;
/** Bow of an edge: its middle leads its ends by this much, travel units. */
export const SWEEP_BOW = 0.025;
/** The easing of every edge: a slow start, a long confident middle, a soft landing. */
export const SWEEP_EASE = [0.7, 0, 0.18, 1] as const;

export interface SweepTiming {
	cover: number;
	reveal: number;
}

/** Cover and reveal durations for a total `duration`, ms. */
export function sweepTiming(duration?: number): SweepTiming {
	const [lo, hi] = SWEEP_DURATION_RANGE;
	const d = Math.min(
		hi,
		Math.max(lo, Number.isFinite(duration) ? (duration as number) : SWEEP_DEFAULT_DURATION)
	);
	const cover = Math.round(d * SWEEP_COVER_SHARE);
	return { cover, reveal: d - cover };
}

/** A CSS-style cubic Bézier easing, x1/x2 in 0..1. Exact at 0 and 1, monotonic in between. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
	const bx = (u: number) => 3 * x1 * u * (1 - u) ** 2 + 3 * x2 * u * u * (1 - u) + u ** 3;
	const by = (u: number) => 3 * y1 * u * (1 - u) ** 2 + 3 * y2 * u * u * (1 - u) + u ** 3;
	const dbx = (u: number) =>
		3 * x1 * (1 - u) ** 2 + 6 * (x2 - x1) * u * (1 - u) + 3 * (1 - x2) * u * u;
	return (t: number) => {
		if (!(t > 0)) return 0;
		if (t >= 1) return 1;
		let u = t;
		for (let i = 0; i < 8; i++) {
			const d = dbx(u);
			if (Math.abs(d) < 1e-6) break;
			const next = u - (bx(u) - t) / d;
			if (next < 0 || next > 1) break;
			u = next;
		}
		// Bisection finishes what Newton could not.
		let lo = 0;
		let hi = 1;
		for (let i = 0; i < 30 && Math.abs(bx(u) - t) > 1e-7; i++) {
			if (bx(u) < t) lo = u;
			else hi = u;
			u = (lo + hi) / 2;
		}
		return by(u);
	};
}

export const sweepEase = cubicBezier(...SWEEP_EASE);

export interface SweepEdges {
	/** Leading edge of each layer, light layers first, the slab last. */
	lead: number[];
	/** Trailing edge of each layer, same order. */
	trail: number[];
}

const clamp01 = (t: number) => Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0));

/**
 * Edges of `lights` light layers plus the slab, at progress `t` (0..1) of a
 * phase. Before covering and after revealing every layer is off screen.
 */
export function sweepEdges(phase: SweepPhase, t: number, lights: number): SweepEdges {
	const n = Math.min(SWEEP_MAX_LAYERS, Math.max(0, Math.round(lights)));
	const from = -SWEEP_MARGIN;
	const span = 1 + 2 * SWEEP_MARGIN;
	const out = 1 + SWEEP_MARGIN;
	// The last layer to move starts n staggers late and still ends on time.
	const run = 1 - n * SWEEP_STAGGER;
	const at = (delay: number) => from + span * sweepEase(clamp01((clamp01(t) - delay) / run));
	const lead: number[] = [];
	const trail: number[] = [];
	for (let k = 0; k <= n; k++) {
		if (phase === "idle") {
			lead.push(from);
			trail.push(from);
		} else if (phase === "covering") {
			lead.push(at(k * SWEEP_STAGGER));
			trail.push(from);
		} else if (phase === "covered") {
			lead.push(out);
			trail.push(from);
		} else {
			// The slab (k = n) leaves first; the deepest light last.
			lead.push(out);
			trail.push(at((n - k) * SWEEP_STAGGER));
		}
	}
	return { lead, trail };
}

/**
 * Where an edge at `e` actually sits at `q` (0..1 across the viewport): slanted
 * and slightly bowed, so it reads as a pane turning rather than a wipe.
 */
export function edgeAt(e: number, q: number): number {
	return e + SWEEP_TILT * (q - 0.5) + SWEEP_BOW * (Math.sin(Math.PI * q) - 2 / Math.PI);
}

/** Does `edges` hide every point of the viewport? True only when the slab is all the way across. */
export function sweepCovers(edges: SweepEdges): boolean {
	const k = edges.lead.length - 1;
	const lead = edges.lead[k]!;
	const trail = edges.trail[k]!;
	// The furthest an edge falls behind, and runs ahead of, its nominal place.
	const behind = SWEEP_TILT / 2 + (SWEEP_BOW * 2) / Math.PI;
	const ahead = SWEEP_TILT / 2 + SWEEP_BOW * (1 - 2 / Math.PI);
	return lead - behind >= 1 && trail + ahead <= 0;
}

/**
 * Travel position `s` and cross position `q` (both 0..1) of a point `(x, y)`
 * in a `w × h` viewport, for a band moving `direction`.
 */
export function sweepAxis(
	direction: SweepDirection,
	x: number,
	y: number,
	w: number,
	h: number
): [number, number] {
	const u = w > 0 ? x / w : 0;
	const v = h > 0 ? y / h : 0;
	switch (direction) {
		case "left":
			return [1 - u, v];
		case "down":
			return [v, u];
		case "up":
			return [1 - v, u];
		default:
			return [u, v];
	}
}

/** Inverse of sweepAxis: the viewport point at travel `s`, cross `q`. */
export function sweepPoint(
	direction: SweepDirection,
	s: number,
	q: number,
	w: number,
	h: number
): [number, number] {
	switch (direction) {
		case "left":
			return [(1 - s) * w, q * h];
		case "down":
			return [q * w, s * h];
		case "up":
			return [q * w, (1 - s) * h];
		default:
			return [s * w, q * h];
	}
}

/** A direction the sweep knows, or `"right"`. */
export function sweepDirection(d: unknown): SweepDirection {
	return d === "left" || d === "up" || d === "down" ? d : "right";
}

/**
 * `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb()` / `rgba()` (commas or spaces) or a
 * house hue name → linear 0..1 triple, alpha dropped. Null for anything else.
 */
export function parseSweepColor(input: string): [number, number, number] | null {
	const s = (SWEEP_HUES[input.trim().toLowerCase()] ?? input).trim();
	const hex = /^#([\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.exec(s);
	if (hex) {
		let h = hex[1]!;
		if (h.length <= 4) h = h.replace(/./g, (c) => c + c);
		return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
	}
	const rgb =
		/^rgba?\(\s*([\d.]+%?)[\s,]+([\d.]+%?)[\s,]+([\d.]+%?)(?:\s*[,/]\s*[\d.]+%?)?\s*\)$/i.exec(s);
	if (rgb) {
		const ch = (c: string) =>
			Math.min(1, Math.max(0, c.endsWith("%") ? parseFloat(c) / 100 : parseFloat(c) / 255));
		return [ch(rgb[1]!), ch(rgb[2]!), ch(rgb[3]!)];
	}
	return null;
}

/** At most SWEEP_MAX_LAYERS non-empty colours, or the defaults. */
export function sweepColors(colors: readonly string[] | undefined): string[] {
	const list = (colors ?? []).filter((c) => typeof c === "string" && c.trim());
	return (list.length ? list : [...SWEEP_DEFAULT_COLORS]).slice(0, SWEEP_MAX_LAYERS);
}
