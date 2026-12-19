/** Pond geometry and static layout, in CSS pixels with y pointing down. */

export interface PondGeometry {
	w: number;
	h: number;
	/** Size scale: 1 at about an 800 px short side. */
	unit: number;
	/** Grass ring width around the pond. */
	margin: number;
}

export function geometry(w: number, h: number): PondGeometry {
	const minDim = Math.max(1, Math.min(w, h));
	return {
		w,
		h,
		unit: Math.min(1.35, Math.max(0.42, minDim / 760)),
		margin: minDim * 0.055 + 12,
	};
}

/** Same formula as `pondSdf` in shaders.ts: negative inside the water. */
export function pondSdf(g: PondGeometry, x: number, y: number): number {
	const cx = g.w / 2;
	const cy = g.h / 2;
	const hx = Math.max(cx - g.margin, 8);
	const hy = Math.max(cy - g.margin, 8);
	const qx = (x - cx) / hx;
	const qy = (y - cy) / hy;
	const a = Math.atan2(qy, qx);
	const r =
		1 + 0.035 * Math.sin(3 * a + 0.7) + 0.025 * Math.sin(5 * a + 2.1) + 0.012 * Math.sin(9 * a + 4);
	const len = Math.pow(Math.pow(Math.abs(qx), 2.3) + Math.pow(Math.abs(qy), 2.3), 1 / 2.3);
	return (len - r) * Math.min(hx, hy);
}

/** Inward-pointing unit normal of the shore at (x, y). */
export function pondInward(g: PondGeometry, x: number, y: number): [number, number] {
	const e = 2;
	const dx = pondSdf(g, x + e, y) - pondSdf(g, x - e, y);
	const dy = pondSdf(g, x, y + e) - pondSdf(g, x, y - e);
	const l = Math.hypot(dx, dy) || 1;
	return [-dx / l, -dy / l];
}

/** Small deterministic PRNG so the layout is the same on every load. */
export function rng(seed: number): () => number {
	let s = seed >>> 0;
	return () => {
		s = (s + 0x6d2b79f5) >>> 0;
		let t = s;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Point on the shoreline along the ray from the centre at angle `a`. */
function shorePoint(g: PondGeometry, a: number): [number, number] {
	const cx = g.w / 2;
	const cy = g.h / 2;
	let lo = 0;
	let hi = Math.hypot(g.w, g.h);
	for (let i = 0; i < 24; i++) {
		const mid = (lo + hi) / 2;
		if (pondSdf(g, cx + Math.cos(a) * mid, cy + Math.sin(a) * mid) < 0) lo = mid;
		else hi = mid;
	}
	return [cx + Math.cos(a) * lo, cy + Math.sin(a) * lo];
}

export interface Layout {
	/** x, y, radius, rotation */
	pads: number[][];
	/** x, y, radius, seed */
	stones: number[][];
}

export function layout(g: PondGeometry): Layout {
	const rand = rng(0x51f0);
	const u = g.unit;
	const stones: number[][] = [];
	const perimeter = Math.PI * (g.w + g.h - 4 * g.margin) * 0.55;
	const n = Math.max(9, Math.min(16, Math.round(perimeter / (95 * u))));
	for (let i = 0; i < n; i++) {
		// leave two open stretches of shore so the rim reads as a garden, not a fence
		const t = (i + 0.5) / n;
		if ((t > 0.08 && t < 0.2) || (t > 0.55 && t < 0.66)) continue;
		const a = t * Math.PI * 2 + (rand() - 0.5) * 0.25;
		const [sx, sy] = shorePoint(g, a);
		const r = (13 + rand() * 13) * u;
		const [ix, iy] = pondInward(g, sx, sy);
		const push = r * (0.15 + rand() * 0.35);
		stones.push([sx - ix * push, sy - iy * push, r, rand()]);
	}
	// a few stones out in the water
	for (const a of [0.42, 2.6, 4.25]) {
		const [sx, sy] = shorePoint(g, a);
		const [ix, iy] = pondInward(g, sx, sy);
		const r = (10 + rand() * 9) * u;
		const inset = r * 2.2 + 18 * u;
		stones.push([sx + ix * inset, sy + iy * inset, r, rand()]);
	}

	const pads: number[][] = [];
	let tries = 0;
	while (pads.length < 5 && tries++ < 400) {
		const x = g.margin + rand() * (g.w - 2 * g.margin);
		const y = g.margin + rand() * (g.h - 2 * g.margin);
		const r = (20 + rand() * 15) * u;
		const sd = pondSdf(g, x, y);
		if (sd > -r - 26 * u) continue;
		// keep the middle open for the school; pads prefer the outer third
		if (sd < -Math.min(g.w, g.h) * 0.24) continue;
		if (pads.some((p) => Math.hypot(p[0] - x, p[1] - y) < p[2] + r + 30 * u)) continue;
		if (stones.some((s) => Math.hypot(s[0] - x, s[1] - y) < s[2] + r + 12 * u)) continue;
		pads.push([x, y, r, rand() * Math.PI * 2]);
	}
	return { pads, stones };
}

export interface Palette {
	shallow: [number, number, number];
	deep: [number, number, number];
	sky: [number, number, number];
	grassA: [number, number, number];
	grassB: [number, number, number];
	sand: [number, number, number];
}

function hex(h: string): [number, number, number] {
	const n = parseInt(h.slice(1), 16);
	return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export const PALETTES: Record<string, Palette> = {
	spring: {
		shallow: hex("#7fd9d4"),
		deep: hex("#2cb4c8"),
		sky: hex("#effcff"),
		grassA: hex("#bfe3a0"),
		grassB: hex("#93cc7c"),
		sand: hex("#efe3c6"),
	},
	jade: {
		shallow: hex("#b4e6c8"),
		deep: hex("#2f9a8a"),
		sky: hex("#f3fbef"),
		grassA: hex("#d3e7a8"),
		grassB: hex("#a3c98a"),
		sand: hex("#ece2c2"),
	},
	dusk: {
		shallow: hex("#d3cdf3"),
		deep: hex("#6f7dd4"),
		sky: hex("#ffece4"),
		grassA: hex("#cfdca6"),
		grassB: hex("#a7bf88"),
		sand: hex("#f2dcc6"),
	},
};
