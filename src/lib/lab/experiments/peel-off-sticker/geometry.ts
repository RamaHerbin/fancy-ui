/**
 * Flat-fold peel geometry. Everything is in the sticker's local pixel space,
 * origin at its top-left, peeling corner C = (w, h) (bottom-right).
 *
 * Folding a sheet so that corner C lands on point P puts the crease on the
 * perpendicular bisector of C and P. Points nearer C than P have been lifted
 * (peeled side); the rest stays glued (face side). The lifted part is the
 * mirror image of the peeled region across that crease.
 */

export interface Vec {
	x: number;
	y: number;
}

export interface Fold {
	/** Unit normal of the crease, pointing from P toward C (into the peeled side). */
	n: Vec;
	/** Midpoint of C and P, a point on the crease. */
	m: Vec;
	/** Rectangle part still glued down. */
	face: Vec[];
	/** Rectangle part lifted, in unfolded (pre-reflection) coordinates. */
	peeled: Vec[];
	/** Share of the sticker area that is lifted, 0..1. */
	share: number;
	/** CSS matrix() reflecting the sticker across the crease (transform-origin 0 0). */
	matrix: string;
	/** |C - P| / 2: depth of the lifted part, measured from the crease to the corner. */
	depth: number;
}

const rect = (w: number, h: number): Vec[] => [
	{ x: 0, y: 0 },
	{ x: w, y: 0 },
	{ x: w, y: h },
	{ x: 0, y: h },
];

/** Sutherland–Hodgman against one half-plane: keep points where side(p) >= 0. */
function clipHalf(poly: Vec[], side: (p: Vec) => number): Vec[] {
	const out: Vec[] = [];
	for (let i = 0; i < poly.length; i++) {
		const a = poly[i]!;
		const b = poly[(i + 1) % poly.length]!;
		const sa = side(a);
		const sb = side(b);
		if (sa >= 0) out.push(a);
		if (sa >= 0 !== sb >= 0) {
			const t = sa / (sa - sb);
			out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
		}
	}
	return out;
}

function area(poly: Vec[]): number {
	let s = 0;
	for (let i = 0; i < poly.length; i++) {
		const a = poly[i]!;
		const b = poly[(i + 1) % poly.length]!;
		s += a.x * b.y - b.x * a.y;
	}
	return Math.abs(s) / 2;
}

export function fold(w: number, h: number, p: Vec): Fold {
	const dx = w - p.x;
	const dy = h - p.y;
	const len = Math.hypot(dx, dy);
	if (len < 0.01 || w <= 0 || h <= 0) {
		return {
			n: { x: Math.SQRT1_2, y: Math.SQRT1_2 },
			m: { x: w, y: h },
			face: rect(w, h),
			peeled: [],
			share: 0,
			matrix: "matrix(1,0,0,1,0,0)",
			depth: 0,
		};
	}
	const n = { x: dx / len, y: dy / len };
	const m = { x: (w + p.x) / 2, y: (h + p.y) / 2 };
	const side = (q: Vec) => (q.x - m.x) * n.x + (q.y - m.y) * n.y;
	const box = rect(w, h);
	const peeled = clipHalf(box, side);
	const face = clipHalf(box, (q) => -side(q));
	const share = area(peeled) / (w * h);
	// Reflection X' = X - 2((X - m)·n) n  =>  A = I - 2nnᵀ, t = 2(m·n) n
	const k = 2 * (m.x * n.x + m.y * n.y);
	const a = 1 - 2 * n.x * n.x;
	const b = -2 * n.x * n.y;
	const d = 1 - 2 * n.y * n.y;
	const matrix = `matrix(${a},${b},${b},${d},${k * n.x},${k * n.y})`;
	return { n, m, face, peeled, share, matrix, depth: len / 2 };
}

export function polygon(poly: Vec[]): string {
	if (poly.length < 3) return "polygon(0 0, 0 0, 0 0)";
	return `polygon(${poly.map((q) => `${q.x.toFixed(2)}px ${q.y.toFixed(2)}px`).join(", ")})`;
}

/**
 * Corner offset (P - C) along unit direction u at which the crease has
 * swept past every corner of the sheet: the whole sticker is lifted.
 */
export function fullPeelOffset(w: number, h: number, u: Vec): Vec {
	let reach = 0;
	for (const q of rect(w, h)) reach = Math.max(reach, (q.x - w) * u.x + (q.y - h) * u.y);
	const dist = 2 * reach + 6;
	return { x: u.x * dist, y: u.y * dist };
}

/**
 * A reflection is a rotation composed with a horizontal mirror:
 * I - 2nnᵀ = R(2·atan2(ny, nx)) · diag(-1, 1). Returns the rigid pose
 * (centre position + angle) of the mirrored sheet, so a loose sticker can
 * continue from the fold without a jump.
 */
export function poseFromFold(
	w: number,
	h: number,
	f: Fold
): { x: number; y: number; angle: number } {
	const angle = 2 * Math.atan2(f.n.y, f.n.x);
	const c0 = { x: w / 2, y: h / 2 };
	const k = 2 * ((c0.x - f.m.x) * f.n.x + (c0.y - f.m.y) * f.n.y);
	return { x: c0.x - k * f.n.x, y: c0.y - k * f.n.y, angle };
}

/** CSS matrix() for a mirrored sheet centred at (x, y), rotated by angle, scaled by s. */
export function poseMatrix(
	w: number,
	h: number,
	x: number,
	y: number,
	angle: number,
	s: number
): string {
	const c = Math.cos(angle) * s;
	const sn = Math.sin(angle) * s;
	// M = s·R(angle)·diag(-1, 1) = [[-c, -sn], [-sn, c]]
	const a = -c;
	const b = -sn;
	const cc = -sn;
	const d = c;
	const e = x - (a * w) / 2 - (cc * h) / 2;
	const f = y - (b * w) / 2 - (d * h) / 2;
	return `matrix(${a},${b},${cc},${d},${e},${f})`;
}

/**
 * Linear-gradient stops placed in pixels along direction `dir` across a w×h
 * box: returns the CSS angle and a function mapping a local point to its
 * position on the gradient line.
 */
export function gradientFrame(w: number, h: number, dir: Vec) {
	const deg = (Math.atan2(dir.x, -dir.y) * 180) / Math.PI;
	const len = Math.abs(w * dir.x) + Math.abs(h * dir.y);
	const at = (q: Vec) => (q.x - w / 2) * dir.x + (q.y - h / 2) * dir.y + len / 2;
	return { deg, at };
}
