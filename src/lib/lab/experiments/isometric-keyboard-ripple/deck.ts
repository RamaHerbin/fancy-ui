/**
 * Geometry for the isometric keyboard deck. Everything is authored in "key
 * units" on the deck plane (gx = along a row, gy = across rows, z = up) and
 * projected with a 2:1 isometric matrix into SVG user units.
 */

/** SVG user units per key unit. */
export const S = 40;
/** Vertical scale of the z axis on screen (relative to S). */
export const ZK = 0.92;
/** Cap height at rest, in key units. */
export const CAP_H = 0.46;
/** Gap between neighbouring footprints (each side), in key units. */
const GAP = 0.07;
/** How much the top face is pulled in from the footprint (the cap's taper). */
const TAPER = 0.085;
const R_FOOT = 0.11;
const R_TOP = 0.09;

export type Pt = readonly [number, number];

export function iso(gx: number, gy: number, z: number): Pt {
	return [(gx - gy) * S, ((gx + gy) * S) / 2 - z * S * ZK];
}

/** Inverse of `iso` on the plane at height z. */
export function unIso(x: number, y: number, z: number): Pt {
	const a = x / S;
	const b = (2 * (y + z * S * ZK)) / S;
	return [(a + b) / 2, (b - a) / 2];
}

/** Rounded rectangle outline on the deck plane, clockwise, as plane points. */
export function roundRect(x0: number, y0: number, x1: number, y1: number, r: number, n = 4): Pt[] {
	const out: Pt[] = [];
	const corners: [number, number, number][] = [
		[x1 - r, y0 + r, -Math.PI / 2],
		[x1 - r, y1 - r, 0],
		[x0 + r, y1 - r, Math.PI / 2],
		[x0 + r, y0 + r, Math.PI],
	];
	for (const [cx, cy, a0] of corners) {
		for (let i = 0; i <= n; i++) {
			const a = a0 + (i / n) * (Math.PI / 2);
			out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
		}
	}
	return out;
}

export function project(points: readonly Pt[], z: number): Pt[] {
	return points.map(([gx, gy]) => iso(gx, gy, z));
}

/** Monotone-chain convex hull. Mutates nothing; returns a new array. */
export function hull(points: Pt[]): Pt[] {
	const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
	if (p.length < 3) return p;
	const cross = (o: Pt, a: Pt, b: Pt) =>
		(a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
	const lower: Pt[] = [];
	for (const q of p) {
		while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0)
			lower.pop();
		lower.push(q);
	}
	const upper: Pt[] = [];
	for (let i = p.length - 1; i >= 0; i--) {
		const q = p[i];
		while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0)
			upper.pop();
		upper.push(q);
	}
	upper.pop();
	lower.pop();
	return lower.concat(upper);
}

export function pts(points: readonly Pt[], dy = 0): string {
	let s = "";
	for (const [x, y] of points) s += `${x.toFixed(2)},${(y + dy).toFixed(2)} `;
	return s;
}

export interface Key {
	/** Stable id, also the `KeyboardEvent.code` it answers to (or "" for none). */
	code: string;
	legend: string;
	x0: number;
	y0: number;
	x1: number;
	y1: number;
	cx: number;
	cy: number;
	/** Footprint outline projected at z = 0 (static). */
	foot: Pt[];
	/** Top outline projected at rest height (moved down on screen when pressed). */
	top: Pt[];
	/** Right-hand (+gx) side face: two footprint corners, two top corners. */
	rightFoot: [Pt, Pt];
	rightTop: [Pt, Pt];
	/** Legend anchor on the top face, plane coordinates in SVG units. */
	lx: number;
	ly: number;
}

type Cell = [width: number, code: string, legend?: string];

const letters = (s: string, prefix: string): Cell[] =>
	[...s].map((c) => [1, `${prefix}${c.toUpperCase()}`] as Cell);

/** A compact five-row deck, 13 units wide. Legends only on a few modifiers. */
const ROWS: Cell[][] = [
	[[1.5, "Escape", "esc"], ...letters("1234567890", "Digit"), [1.5, "Backspace", "del"]],
	[[1.25, "Tab", "tab"], ...letters("qwertyuiop", "Key"), [1.75, "Backslash"]],
	[[1.75, "CapsLock"], ...letters("asdfghjkl", "Key"), [2.25, "Enter", "ret"]],
	[
		[2.25, "ShiftLeft", "shift"],
		...letters("zxcvbnm", "Key"),
		[1, "Comma"],
		[1, "Period"],
		[1.75, "ShiftRight"],
	],
	[
		[1.5, "Fn", "fn"],
		[1.25, "AltLeft"],
		[1.25, "MetaLeft"],
		[5, "Space"],
		[1.25, "MetaRight"],
		[1.25, "AltRight"],
		[1.5, "ContextMenu", "ctl"],
	],
];

export const DECK_W = 13;
export const DECK_D = ROWS.length;

export function buildKeys(): Key[] {
	const keys: Key[] = [];
	ROWS.forEach((row, r) => {
		let gx = 0;
		for (const [w, code, legend = ""] of row) {
			const x0 = gx + GAP;
			const x1 = gx + w - GAP;
			const y0 = r + GAP;
			const y1 = r + 1 - GAP;
			const t0x = x0 + TAPER;
			const t1x = x1 - TAPER;
			const t0y = y0 + TAPER * 0.7;
			const t1y = y1 - TAPER * 1.3;
			keys.push({
				code,
				legend,
				x0: gx,
				y0: r,
				x1: gx + w,
				y1: r + 1,
				cx: gx + w / 2,
				cy: r + 0.5,
				foot: project(roundRect(x0, y0, x1, y1, R_FOOT), 0),
				top: project(roundRect(t0x, t0y, t1x, t1y, R_TOP), CAP_H),
				rightFoot: [iso(x1, y0 + R_FOOT, 0), iso(x1, y1 - R_FOOT, 0)],
				rightTop: [iso(t1x, t0y + R_TOP, CAP_H), iso(t1x, t1y - R_TOP, CAP_H)],
				lx: (t0x + 0.12) * S,
				ly: (t0y + 0.3) * S,
			});
			gx += w;
		}
	});
	return keys;
}

/** Distance from a point to the nearest point of a key's cell, in key units. */
export function distToCell(k: Key, x: number, y: number): number {
	const dx = Math.max(k.x0 - x, 0, x - k.x1);
	const dy = Math.max(k.y0 - y, 0, y - k.y1);
	return Math.hypot(dx, dy);
}

/* ---- The case the keys sit in ---- */

export const CASE_THICK = 0.62;
const caseOutline = roundRect(-0.8, -0.8, DECK_W + 0.8, DECK_D + 2.25, 0.75, 8);
export const caseTop = project(caseOutline, 0);
export const caseBody = hull([...caseTop, ...project(caseOutline, -CASE_THICK)]);
export const well = project(roundRect(-0.22, -0.22, DECK_W + 0.22, DECK_D + 0.22, 0.28, 5), 0);
export const strip = project(roundRect(4.2, DECK_D + 0.75, 8.8, DECK_D + 1.75, 0.32, 5), 0);
/** Plane-space anchor for the small etched label on the palm rest (SVG units). */
export const etch = { x: 0.1 * S, y: (DECK_D + 1.62) * S };

export function bounds(points: readonly Pt[]): { x: number; y: number; w: number; h: number } {
	let x0 = Infinity;
	let y0 = Infinity;
	let x1 = -Infinity;
	let y1 = -Infinity;
	for (const [x, y] of points) {
		x0 = Math.min(x0, x);
		y0 = Math.min(y0, y);
		x1 = Math.max(x1, x);
		y1 = Math.max(y1, y);
	}
	return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
