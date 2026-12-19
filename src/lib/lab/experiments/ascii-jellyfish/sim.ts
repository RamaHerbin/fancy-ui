/**
 * Swimming body + verlet tentacles for the glyph jellyfish.
 * Everything is in CSS pixels and integrated at a fixed 60 Hz step.
 */

export const STEP = 1 / 60;
export const SEGMENTS = 22;
/** Vertical squash of the dome relative to its width. */
export const DOME_FLAT = 0.78;

export interface Chain {
	px: Float32Array;
	py: Float32Array;
	ox: Float32Array;
	oy: Float32Array;
	/** Anchor across the bell, -1..1 in normalised bell space. */
	anchor: number;
	/** Anchor depth in normalised bell space (negative = below the centre). */
	depth: number;
	/** Length as a multiple of the bell radius, before the reach control. */
	length: number;
	/** Splay of the rest direction, radians. */
	spread: number;
	phase: number;
	oral: boolean;
}

export interface Ring {
	x: number;
	y: number;
	age: number;
}

export interface Jelly {
	x: number;
	y: number;
	vx: number;
	vy: number;
	/** Heading angle, 0 = bell pointing up, clockwise positive. */
	a: number;
	av: number;
	phase: number;
	/** Bell contraction 0 (relaxed) .. 1 (fully closed). */
	k: number;
	boost: number;
	upTimer: number;
	fear: number;
	keyX: number;
	keyY: number;
	/** Last pointer position and how strongly its glyph ring shows (0..1). */
	ptrX: number;
	ptrY: number;
	ptrGlow: number;
	time: number;
	R: number;
	reach: number;
	chains: Chain[];
	rings: Ring[];
}

export interface Pointer {
	x: number;
	y: number;
	on: boolean;
}

export interface SimParams {
	w: number;
	h: number;
	period: number;
	skittish: number;
}

const ANCHORS: ReadonlyArray<[number, number, number, boolean]> = [
	// anchor, length, spread, oral
	[-0.9, 2.9, -0.32, false],
	[-0.62, 3.2, -0.16, false],
	[-0.34, 1.95, -0.06, true],
	[-0.11, 2.2, -0.02, true],
	[0.11, 2.15, 0.02, true],
	[0.34, 1.9, 0.06, true],
	[0.62, 3.15, 0.16, false],
	[0.9, 2.85, 0.32, false],
];

/**
 * Scalloped lower margin of the bell, in normalised bell space. The margin
 * hangs lower at the sides than in the middle, so the opening stays readable
 * at any tilt, and the scallops deepen as the bell contracts (k = 0..1).
 */
export function rimLevel(xs: number, k = 0): number {
	const sag = 0.13 * xs * xs;
	const depth = 0.055 * (1 + 1.4 * k);
	return 0.03 - sag - depth * (0.5 + 0.5 * Math.cos(xs * Math.PI * 7));
}

/** Fast close, slower smooth release: both ends have zero slope. */
export function contraction(p: number): number {
	const close = 0.3;
	if (p < close) return 0.5 - 0.5 * Math.cos((Math.PI * p) / close);
	const u = (p - close) / (1 - close);
	return 0.5 + 0.5 * Math.cos(Math.PI * u);
}

export function bellScale(k: number): { sx: number; sy: number } {
	return { sx: 1 - 0.35 * k, sy: 1 + 0.2 * k };
}

function anchorWorld(j: Jelly, c: Chain): [number, number] {
	const { sx, sy } = bellScale(j.k);
	const hx = Math.sin(j.a);
	const hy = -Math.cos(j.a);
	const depth = c.oral ? c.depth : rimLevel(c.anchor, j.k) + 0.03;
	const lx = c.anchor * j.R * sx * 0.86;
	const ly = depth * j.R * sy * DOME_FLAT;
	return [j.x + hx * ly - hy * lx, j.y + hy * ly + hx * lx];
}

function segLength(j: Jelly, c: Chain): number {
	return (c.length * j.R * j.reach) / (SEGMENTS - 1);
}

/**
 * Composed hanging pose: anchors on the rim, chains falling behind the bell
 * with a gentle S curve. Used to seed the sim and as the reduced-motion pose.
 */
export function layRestPose(j: Jelly, sway = 0): void {
	const hx = Math.sin(j.a);
	const hy = -Math.cos(j.a);
	for (const c of j.chains) {
		const [ax, ay] = anchorWorld(j, c);
		const seg = segLength(j, c);
		const base = Math.atan2(-hy, -hx);
		// fan out at the rim, gather below, each arm with its own slow S curve
		const flare = -c.spread * (c.oral ? 2.2 : 1.6);
		const curve = (c.oral ? 0.22 : 0.4) * (c.anchor < 0 ? -1 : 1);
		let x = ax;
		let y = ay;
		for (let i = 0; i < SEGMENTS; i++) {
			const t = i / (SEGMENTS - 1);
			const bend = base + flare * (1 - 0.85 * t) + Math.sin(t * 4.2 + c.phase + sway) * curve * t;
			if (i > 0) {
				x += Math.cos(bend) * seg;
				y += Math.sin(bend) * seg;
			}
			c.px[i] = x;
			c.py[i] = y;
			c.ox[i] = x;
			c.oy[i] = y;
		}
	}
}

export function createJelly(w: number, h: number, R: number, reach: number): Jelly {
	const chains: Chain[] = ANCHORS.map(([anchor, length, spread, oral], i) => ({
		px: new Float32Array(SEGMENTS),
		py: new Float32Array(SEGMENTS),
		ox: new Float32Array(SEGMENTS),
		oy: new Float32Array(SEGMENTS),
		anchor,
		depth: oral ? -0.03 : rimLevel(anchor) + 0.03,
		length,
		spread,
		phase: i * 1.37,
		oral,
	}));
	const j: Jelly = {
		x: w * 0.5,
		y: h * 0.36,
		vx: 0,
		vy: 0,
		a: 0,
		av: 0,
		phase: 0.55,
		k: contraction(0.55),
		boost: 0,
		upTimer: 0,
		fear: 0,
		keyX: 0,
		keyY: 0,
		ptrX: 0,
		ptrY: 0,
		ptrGlow: 0,
		time: 0,
		R,
		reach,
		chains,
		rings: [],
	};
	layRestPose(j);
	return j;
}

function wrapAngle(a: number): number {
	return Math.atan2(Math.sin(a), Math.cos(a));
}

function smooth(e0: number, e1: number, x: number): number {
	const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
	return t * t * (3 - 2 * t);
}

/** Strong upward stroke: restart the contraction with extra thrust. */
export function burst(j: Jelly): void {
	if (j.phase > 0.3) j.phase = 0;
	j.boost = 2.4;
	j.upTimer = 0.9;
	j.rings.push({ x: j.x, y: j.y, age: 0 });
	if (j.rings.length > 4) j.rings.shift();
}

export function nudge(j: Jelly, dx: number, dy: number): void {
	j.vx += dx * j.R * 0.9;
	j.vy += dy * j.R * 0.9;
	j.keyX += dx * 1.6;
	j.keyY += dy * 1.6;
}

export function step(j: Jelly, p: SimParams, ptr: Pointer): void {
	const dt = STEP;
	const R = j.R;
	j.time += dt;

	// --- steering: where would it like to go? ---------------------------------
	const tx = p.w * (0.5 + 0.26 * Math.sin(j.time * 0.13));
	const ty = p.h * (0.44 + 0.14 * Math.sin(j.time * 0.083 + 1.3));
	let ddx = tx - j.x;
	let ddy = ty - j.y;
	const dl = Math.hypot(ddx, ddy) || 1;
	const pull = Math.min(1, dl / (R * 2.5));
	// a frightened jellyfish forgets its wander target and just leaves
	const wander = 1 - Math.min(1, j.fear * 1.6);
	let sx = (ddx / dl) * pull * 0.6 * wander;
	let sy = ((ddy / dl) * pull - 0.15) * wander;

	const m = R * 1.6;
	if (j.x < m) sx += ((m - j.x) / m) * 2.4;
	if (j.x > p.w - m) sx -= ((j.x - (p.w - m)) / m) * 2.4;
	if (j.y < m) sy += ((m - j.y) / m) * 2.8;
	const bottom = p.h - R * 1.2;
	if (j.y > bottom) sy -= ((j.y - bottom) / R) * 2.8;

	let fearTarget = 0;
	let ringTarget = 0;
	if (ptr.on) {
		j.ptrX = ptr.x;
		j.ptrY = ptr.y;
	}
	if (ptr.on && p.skittish > 0) {
		ddx = j.x - ptr.x;
		ddy = j.y - ptr.y;
		const d = Math.hypot(ddx, ddy) || 1;
		const reach = R * 3.4;
		ringTarget = 1 - smooth(reach, reach * 1.6, d);
		if (d < reach) {
			const s = 1 - d / reach;
			fearTarget = Math.min(1, s * 1.8 * p.skittish);
			sx += (ddx / d) * s * 4 * p.skittish;
			sy += (ddy / d) * s * 4 * p.skittish;
			const push = s * s * R * 4 * p.skittish * dt;
			j.vx += (ddx / d) * push;
			j.vy += (ddy / d) * push;
		}
	}
	j.fear += (fearTarget - j.fear) * (1 - Math.exp(-dt * 3));
	j.ptrGlow += (ringTarget - j.ptrGlow) * (1 - Math.exp(-dt * (ringTarget > j.ptrGlow ? 8 : 2)));

	sx += j.keyX;
	sy += j.keyY;
	const keyDecay = Math.exp(-dt * 1.4);
	j.keyX *= keyDecay;
	j.keyY *= keyDecay;

	if (j.upTimer > 0) {
		j.upTimer -= dt;
		sx *= 0.2;
		sy = sy * 0.2 - 5;
	}
	j.boost *= Math.exp(-dt * 1.3);

	const sl = Math.hypot(sx, sy) || 1;
	let desired = Math.atan2(sx, -sy);
	// A calm jellyfish keeps its bell roughly up; only fear or a nudge tips it over.
	const calm = 1 - Math.min(1, j.fear * 2.5 + Math.hypot(j.keyX, j.keyY) + j.upTimer);
	const limit = 0.32 + 1.2 * (1 - calm);
	desired = Math.max(-limit, Math.min(limit, desired));
	const turn = 4.2 + j.fear * 4 + j.upTimer * 8;
	j.av += (wrapAngle(desired - j.a) * turn - j.av * 2.9) * dt;
	j.a = wrapAngle(j.a + j.av * dt);

	// --- pulse and thrust ---------------------------------------------------
	const period = p.period * (1 - 0.38 * j.fear) * (j.boost > 0.3 ? 0.8 : 1);
	j.phase += dt / period;
	if (j.phase >= 1) j.phase -= 1;
	const kPrev = j.k;
	j.k = contraction(j.phase);
	const dk = Math.max(0, (j.k - kPrev) / dt);

	const hx = Math.sin(j.a);
	const hy = -Math.cos(j.a);
	// strokes only push hard when the bell faces where it wants to go
	const align = Math.max(0, (hx * sx + hy * sy) / sl);
	const effort = Math.min(1, 0.25 + 0.75 * align * Math.min(1, sl));
	const thrust = dk * R * 1.5 * effort;
	// a requested burst always drives upward, whatever way the bell faces
	const lift = dk * R * 1.5 * j.boost;
	j.vx += hx * thrust * dt;
	j.vy += hy * thrust * dt - lift * dt + R * 0.3 * dt; // passive sink

	const drag = Math.exp(-dt * 1.5);
	j.vx *= drag;
	j.vy *= drag;
	// soft walls act on the body too, so a fleeing jellyfish never leaves the box
	const wall = R * 1.4;
	const wk = 14 * dt;
	if (j.x < wall) j.vx += (wall - j.x) * wk;
	if (j.x > p.w - wall) j.vx -= (j.x - (p.w - wall)) * wk;
	if (j.y < wall) j.vy += (wall - j.y) * wk;
	if (j.y > p.h - wall) j.vy -= (j.y - (p.h - wall)) * wk;
	j.x += j.vx * dt;
	j.y += j.vy * dt;
	j.x = Math.min(p.w + R, Math.max(-R, j.x));
	j.y = Math.min(p.h + R, Math.max(-R, j.y));

	for (const r of j.rings) r.age += dt;
	while (j.rings.length && j.rings[0].age > 1.6) j.rings.shift();

	// --- tentacles -----------------------------------------------------------
	// Each chain is pulled toward a trailing direction: behind the bell at rest,
	// behind the motion while swimming. Fear makes that pull stronger so the
	// whole bundle streams back along the escape path.
	const damp = 0.9;
	const dt2 = dt * dt;
	const nhx = Math.sin(j.a);
	const nhy = -Math.cos(j.a);
	const speed = Math.hypot(j.vx, j.vy);
	// only forward travel bends the trail: the passive sink between strokes
	// must not flip the tentacles up over the bell
	const forward = speed > 1e-3 ? Math.max(0, (j.vx * nhx + j.vy * nhy) / speed) : 0;
	const follow = smooth(R * 0.3, R * 1.4, speed) * forward * (0.35 + 0.65 * j.fear);
	let tdx = -nhx;
	let tdy = -nhy;
	if (speed > 1e-3) {
		tdx = tdx * (1 - follow) - (j.vx / speed) * follow;
		tdy = tdy * (1 - follow) - (j.vy / speed) * follow;
		const tl = Math.hypot(tdx, tdy) || 1;
		tdx /= tl;
		tdy /= tl;
	}
	const trail = Math.atan2(tdy, tdx);
	const gain = 1 + 1.6 * j.fear;
	const calmWave = 1 - 0.6 * j.fear;
	for (const c of j.chains) {
		const [ax, ay] = anchorWorld(j, c);
		c.px[0] = ax;
		c.py[0] = ay;
		c.ox[0] = ax;
		c.oy[0] = ay;
		const rest = trail - c.spread * (1 - 0.5 * j.fear);
		const rdx = Math.cos(rest);
		const rdy = Math.sin(rest);
		const seg = segLength(j, c);
		// Verlet inertia, then a position-based angular spring: each node eases
		// toward the spot one segment from its parent along the trail angle plus
		// a small travelling wave. Stiff at the root, loose at the tip (3:1).
		const amp = (c.oral ? 0.16 : 0.24) * calmWave;
		const curl = Math.max(-0.5, Math.min(0.5, -j.av * 0.35));
		for (let i = 1; i < SEGMENTS; i++) {
			const t = i / (SEGMENTS - 1);
			const vx = (c.px[i] - c.ox[i]) * damp;
			const vy = (c.py[i] - c.oy[i]) * damp;
			c.ox[i] = c.px[i];
			c.oy[i] = c.py[i];
			c.px[i] += vx;
			c.py[i] += vy + R * 0.4 * dt2;
			const wave = Math.sin(j.time * (c.oral ? 1.7 : 2.3) - i * 0.42 + c.phase) * amp * (0.3 + t);
			const ang = rest + wave + curl * t;
			const gx = c.px[i - 1] + Math.cos(ang) * seg;
			const gy = c.py[i - 1] + Math.sin(ang) * seg;
			const stiff = Math.min(0.5, 0.21 * gain * (1 - 0.67 * t));
			c.px[i] += (gx - c.px[i]) * stiff;
			c.py[i] += (gy - c.py[i]) * stiff;
			pushOutOfBell(j, c, i);
		}
		// follow-the-leader distance constraint with a bend limit: no segment
		// turns more than ~25 degrees from the one before, and none points more
		// than ~45 degrees off the trailing axis, so chains can never loop.
		let pdx = rdx;
		let pdy = rdy;
		for (let i = 1; i < SEGMENTS; i++) {
			const dx = c.px[i] - c.px[i - 1];
			const dy = c.py[i] - c.py[i - 1];
			const d = Math.hypot(dx, dy) || 1e-6;
			let ux = dx / d;
			let uy = dy / d;
			[ux, uy] = clampTurn(pdx, pdy, ux, uy, i === 1 ? 0.8 : BEND);
			[ux, uy] = clampTurn(tdx, tdy, ux, uy, SWING);
			c.px[i] = c.px[i - 1] + ux * seg;
			c.py[i] = c.py[i - 1] + uy * seg;
			pdx = ux;
			pdy = uy;
		}
	}
}

const BEND = (25 * Math.PI) / 180;
const SWING = (45 * Math.PI) / 180;

/** Rotate unit vector u toward unit vector p so the angle between them is at most lim. */
function clampTurn(px: number, py: number, ux: number, uy: number, lim: number): [number, number] {
	const ang = Math.atan2(px * uy - py * ux, px * ux + py * uy);
	if (Math.abs(ang) <= lim) return [ux, uy];
	const a = Math.sign(ang) * lim;
	const cs = Math.cos(a);
	const sn = Math.sin(a);
	return [px * cs - py * sn, px * sn + py * cs];
}

/**
 * Keep a tentacle node out of the dome: if it sits inside the bell SDF, move it
 * to the nearer of the dome surface or the rim plane (in bell space).
 */
function pushOutOfBell(j: Jelly, c: Chain, i: number): void {
	const { sx, sy } = bellScale(j.k);
	const hx = Math.sin(j.a);
	const hy = -Math.cos(j.a);
	const ex = -hy;
	const ey = hx;
	const kx = j.R * sx;
	const ky = j.R * sy * DOME_FLAT;
	const px = c.px[i] - j.x;
	const py = c.py[i] - j.y;
	let xs = (px * ex + py * ey) / kx;
	let ys = (px * hx + py * hy) / ky;
	const rad = Math.hypot(xs, ys);
	const floor = rimLevel(xs, j.k) - 0.05;
	if (rad >= 1.06 || ys <= floor) return;
	const outward = 1.06 - rad;
	const down = ys - floor;
	// only the crown pushes sideways; near the margin a node always drops below
	if (ys > 0.3 && outward < down && rad > 1e-3) {
		xs *= 1.06 / rad;
		ys *= 1.06 / rad;
	} else {
		ys = floor;
	}
	const nx = j.x + ex * xs * kx + hx * ys * ky;
	const ny = j.y + ey * xs * kx + hy * ys * ky;
	c.ox[i] += nx - c.px[i];
	c.oy[i] += ny - c.py[i];
	c.px[i] = nx;
	c.py[i] = ny;
}

/** Reduced-motion presentation: fixed place and heading, slow 4 s pulse only. */
export function presentStill(j: Jelly, w: number, h: number, seconds: number): void {
	j.x = w * 0.5;
	j.y = h * 0.34;
	j.a = 0.12;
	j.av = 0;
	j.vx = 0;
	j.vy = 0;
	j.rings.length = 0;
	j.ptrGlow = 0;
	j.fear = 0;
	j.k = 0.5 - 0.5 * Math.cos((seconds / 4) * Math.PI * 2);
	j.k *= 0.7;
	j.time = 0;
	layRestPose(j, 0.4);
}
