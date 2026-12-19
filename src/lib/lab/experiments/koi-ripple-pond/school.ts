/**
 * The school: boids (separation, alignment, cohesion, wander, shore avoidance,
 * flee from disturbances, seek food) driving follow-the-leader spines. Each koi
 * is drawn as a chain of ellipses whose lateral swim wave is added at draw time.
 */
import { pondInward, pondSdf, rng, type PondGeometry } from "./scene.js";

export const SPINE = 8;
const SEGMENTS = SPINE - 1;
/** Body + tail + two pectoral fins. */
export const PARTS_PER_KOI = SEGMENTS + 3;
/** Floats per instance: three vec4 attributes. */
export const STRIDE = 12;

/** Half width of each body segment as a fraction of body length, head to tail. */
const WIDTH = [0.088, 0.106, 0.11, 0.1, 0.084, 0.064, 0.044];
const WIDTH_MAX = 0.11;

export interface Koi {
	x: number;
	y: number;
	vx: number;
	vy: number;
	len: number;
	seed: number;
	variety: number;
	phase: number;
	wander: number;
	/** Spine joints, head first: x0, y0, x1, y1, ... */
	spine: Float32Array;
}

export interface Disturbance {
	x: number;
	y: number;
	/** Seconds since it happened. */
	age: number;
	strength: number;
}

export interface Food {
	x: number;
	y: number;
	/** < 0 while still falling in, counts up to 0. */
	land: number;
	alpha: number;
	eaten: boolean;
}

/** Koi keep a readable size on small screens: never below 0.64 of their full size. */
function koiScale(unit: number): number {
	return Math.max(unit, 0.64);
}

export function makeSchool(count: number, g: PondGeometry, seed = 7): Koi[] {
	const rand = rng(seed);
	const school: Koi[] = [];
	for (let i = 0; i < count; i++) school.push(spawn(i, g, rand));
	return school;
}

function spawn(i: number, g: PondGeometry, rand: () => number): Koi {
	const u = g.unit;
	let x = g.w / 2;
	let y = g.h / 2;
	for (let t = 0; t < 60; t++) {
		x = g.margin + rand() * (g.w - 2 * g.margin);
		y = g.margin + rand() * (g.h - 2 * g.margin);
		if (pondSdf(g, x, y) < -Math.min(g.w, g.h) * 0.16) break;
	}
	const a = rand() * Math.PI * 2;
	const len = (52 + rand() * 22) * koiScale(u);
	const spine = new Float32Array(SPINE * 2);
	const seg = len / SEGMENTS;
	// lay the body out along a gentle arc so the first frame already looks alive
	const curl = (rand() - 0.5) * 0.5;
	let px = x;
	let py = y;
	let pa = a + Math.PI;
	for (let j = 0; j < SPINE; j++) {
		spine[j * 2] = px;
		spine[j * 2 + 1] = py;
		pa += curl;
		px += Math.cos(pa) * seg;
		py += Math.sin(pa) * seg;
	}
	const sp = 30 * u;
	return {
		x,
		y,
		vx: Math.cos(a) * sp,
		vy: Math.sin(a) * sp,
		len,
		seed: rand() * 10,
		// make sure every school has the classic red-and-white pattern well represented
		variety: i % 6 === 2 ? 2 : i % 6 === 4 ? 3 : i % 3 === 1 ? 1 : 0,
		phase: rand() * Math.PI * 2,
		wander: rand() * Math.PI * 2,
		spine,
	};
}

export function resizeSchool(school: Koi[], count: number, g: PondGeometry): void {
	if (school.length > count) school.length = count;
	const rand = rng(1000 + school.length * 31);
	while (school.length < count) school.push(spawn(school.length, g, rand));
}

/** Map every koi from an old box to a new one so a resize keeps the composition. */
export function rescaleSchool(school: Koi[], from: PondGeometry, to: PondGeometry): void {
	const sx = to.w / Math.max(1, from.w);
	const sy = to.h / Math.max(1, from.h);
	const su = to.unit / from.unit;
	const sl = koiScale(to.unit) / koiScale(from.unit);
	for (const k of school) {
		k.x *= sx;
		k.y *= sy;
		k.vx *= su;
		k.vy *= su;
		k.len *= sl;
		for (let j = 0; j < SPINE; j++) {
			k.spine[j * 2] *= sx;
			k.spine[j * 2 + 1] *= sy;
		}
	}
}

export interface StepEnv {
	g: PondGeometry;
	disturbances: Disturbance[];
	food: Food[];
	/** 1 = normal; reduced motion uses a slow glide. */
	pace: number;
	onEat: (f: Food) => void;
}

export function stepSchool(school: Koi[], dt: number, env: StepEnv): void {
	const { g, disturbances, food, pace } = env;
	const u = g.unit;
	const cruise = 34 * u * pace;
	const dash = 175 * u * Math.max(pace, 0.35);
	const maxForce = 70 * u;
	for (let i = 0; i < school.length; i++) {
		const k = school[i];
		let ax = 0;
		let ay = 0;
		let sepX = 0;
		let sepY = 0;
		let aliX = 0;
		let aliY = 0;
		let cohX = 0;
		let cohY = 0;
		let nAli = 0;
		const sepR = k.len * 0.75;
		const nearR = 140 * u;
		for (let j = 0; j < school.length; j++) {
			if (j === i) continue;
			const o = school[j];
			const dx = k.x - o.x;
			const dy = k.y - o.y;
			const d2 = dx * dx + dy * dy;
			if (d2 > nearR * nearR) continue;
			const d = Math.sqrt(d2) || 1;
			if (d < sepR) {
				const f = (sepR - d) / sepR;
				sepX += (dx / d) * f;
				sepY += (dy / d) * f;
			}
			aliX += o.vx;
			aliY += o.vy;
			cohX += o.x;
			cohY += o.y;
			nAli++;
		}
		ax += sepX * maxForce * 1.6;
		ay += sepY * maxForce * 1.6;
		if (nAli > 0) {
			const al = Math.hypot(aliX, aliY) || 1;
			ax += (aliX / al) * maxForce * 0.35;
			ay += (aliY / al) * maxForce * 0.35;
			const cx = cohX / nAli - k.x;
			const cy = cohY / nAli - k.y;
			const cl = Math.hypot(cx, cy) || 1;
			ax += (cx / cl) * maxForce * 0.25;
			ay += (cy / cl) * maxForce * 0.25;
		}

		// lazy wander: a heading offset that drifts smoothly
		k.wander += (Math.sin(k.seed * 3.1 + k.phase * 0.07) * 0.9 + (Math.random() - 0.5) * 1.4) * dt;
		const sp = Math.hypot(k.vx, k.vy) || 1;
		const hx = k.vx / sp;
		const hy = k.vy / sp;
		const wa = Math.sin(k.wander) * 0.9;
		ax += (hx * Math.cos(wa) - hy * Math.sin(wa)) * maxForce * 0.3;
		ay += (hx * Math.sin(wa) + hy * Math.cos(wa)) * maxForce * 0.3;

		// a loose pull toward open water so the school roams the middle, not the rim
		{
			const cx = (g.w / 2 - k.x) / (g.w / 2);
			const cy = (g.h / 2 - k.y) / (g.h / 2);
			const far = Math.min(1, Math.hypot(cx, cy));
			ax += cx * far * maxForce * 0.6;
			ay += cy * far * maxForce * 0.6;
		}

		// shore: steer back in, harder the closer the head gets
		const sd = pondSdf(g, k.x, k.y);
		const band = 70 * u;
		if (sd > -band) {
			const [ix, iy] = pondInward(g, k.x, k.y);
			const f = Math.min(3, ((sd + band) / band) ** 2) * maxForce * 2.2;
			ax += ix * f;
			ay += iy * f;
		}

		// flee from fresh disturbances
		let fear = 0;
		for (const dz of disturbances) {
			const life = 2.4;
			if (dz.age > life) continue;
			const R = 230 * u * dz.strength;
			const dx = k.x - dz.x;
			const dy = k.y - dz.y;
			const d = Math.hypot(dx, dy) || 1;
			if (d > R) continue;
			const f = (1 - d / R) * (1 - dz.age / life) ** 1.5;
			ax += (dx / d) * f * maxForce * 9;
			ay += (dy / d) * f * maxForce * 9;
			fear = Math.max(fear, f);
		}

		// food: the nearest pellet on the water within reach pulls hard
		let hungry = 0;
		let best: Food | null = null;
		let bestD = 520 * u;
		for (const f of food) {
			if (f.eaten || f.land < 0) continue;
			const d = Math.hypot(f.x - k.x, f.y - k.y);
			if (d < bestD) {
				bestD = d;
				best = f;
			}
		}
		if (best) {
			const dx = best.x - k.x;
			const dy = best.y - k.y;
			const d = Math.hypot(dx, dy) || 1;
			ax += (dx / d) * maxForce * 3;
			ay += (dy / d) * maxForce * 3;
			hungry = 1;
			if (d < 9 * u + k.len * 0.08) env.onEat(best);
		}

		k.vx += ax * dt;
		k.vy += ay * dt;
		// speed eases toward a target instead of snapping: fear makes a dash, food a brisk swim
		const target =
			cruise * (1 + 0.25 * Math.sin(k.phase * 0.05 + k.seed)) + fear * dash + hungry * cruise * 1.6;
		const cur = Math.hypot(k.vx, k.vy) || 1;
		const ease = 1 - Math.exp(-dt * (fear > 0.05 ? 7 : 1.8));
		const next = cur + (target - cur) * ease;
		k.vx = (k.vx / cur) * next;
		k.vy = (k.vy / cur) * next;
		k.x += k.vx * dt;
		k.y += k.vy * dt;
		// a hard floor in case a dash overshoots the steering band
		const after = pondSdf(g, k.x, k.y);
		if (after > -8 * u) {
			const [ix, iy] = pondInward(g, k.x, k.y);
			k.x += ix * (after + 8 * u);
			k.y += iy * (after + 8 * u);
		}

		// tail beat frequency follows speed
		k.phase += dt * (3.2 + (next / (k.len * 0.9)) * 5.5);

		// follow-the-leader spine
		const seg = k.len / SEGMENTS;
		k.spine[0] = k.x;
		k.spine[1] = k.y;
		for (let j = 1; j < SPINE; j++) {
			const px = k.spine[(j - 1) * 2];
			const py = k.spine[(j - 1) * 2 + 1];
			let dx = k.spine[j * 2] - px;
			let dy = k.spine[j * 2 + 1] - py;
			const d = Math.hypot(dx, dy) || 1;
			dx /= d;
			dy /= d;
			k.spine[j * 2] = px + dx * seg;
			k.spine[j * 2 + 1] = py + dy * seg;
		}
	}
}

/**
 * Write instance data for every koi part. The swim wave is applied here, on a
 * copy of the spine, so it never feeds back into the physics.
 */
export function buildInstances(school: Koi[], out: Float32Array, wave: number): number {
	const pts = new Float32Array(SPINE * 2);
	let n = 0;
	const put = (
		cx: number,
		cy: number,
		ang: number,
		kind: number,
		hl: number,
		hw: number,
		seed: number,
		ub: number,
		du: number,
		wr: number,
		flap: number,
		variety: number
	) => {
		const o = n * STRIDE;
		out[o] = cx;
		out[o + 1] = cy;
		out[o + 2] = ang;
		out[o + 3] = kind;
		out[o + 4] = hl;
		out[o + 5] = hw;
		out[o + 6] = seed;
		out[o + 7] = ub;
		out[o + 8] = du;
		out[o + 9] = wr;
		out[o + 10] = flap;
		out[o + 11] = variety;
		n++;
	};
	for (const k of school) {
		const speed = Math.hypot(k.vx, k.vy);
		const amp = k.len * 0.075 * wave * Math.min(1.4, 0.45 + speed / (k.len * 1.2));
		for (let j = 0; j < SPINE; j++) {
			const j0 = Math.max(0, j - 1);
			const j1 = Math.min(SPINE - 1, j + 1);
			let tx = k.spine[j0 * 2] - k.spine[j1 * 2];
			let ty = k.spine[j0 * 2 + 1] - k.spine[j1 * 2 + 1];
			const tl = Math.hypot(tx, ty) || 1;
			tx /= tl;
			ty /= tl;
			const t = j / (SPINE - 1);
			// the head barely moves; the wave grows toward the tail
			const lat = Math.sin(k.phase - j * 0.85) * amp * (0.12 + t ** 1.3);
			pts[j * 2] = k.spine[j * 2] - ty * lat;
			pts[j * 2 + 1] = k.spine[j * 2 + 1] + tx * lat;
		}
		const len = k.len;
		const seg = len / SEGMENTS;
		const dir = (j: number) =>
			Math.atan2(pts[j * 2 + 1] - pts[(j + 1) * 2 + 1], pts[j * 2] - pts[(j + 1) * 2]);

		// pectoral fins behind the head, flapping a little out of phase
		const fa = dir(1);
		const fx = pts[2] * 0.7 + pts[4] * 0.3;
		const fy = pts[3] * 0.7 + pts[5] * 0.3;
		const flap = Math.sin(k.phase * 0.5) * 0.25;
		for (const side of [-1, 1]) {
			const out_ = fa + Math.PI + side * (1.0 + flap);
			const sideX = Math.cos(fa + (side * Math.PI) / 2) * len * 0.085;
			const sideY = Math.sin(fa + (side * Math.PI) / 2) * len * 0.085;
			const hl = len * 0.085;
			const ang = out_ + Math.PI;
			put(
				fx + sideX - Math.cos(ang) * hl * 0.8,
				fy + sideY - Math.sin(ang) * hl * 0.8,
				ang,
				1,
				hl,
				len * 0.045,
				k.seed,
				0,
				0,
				0,
				flap,
				k.variety
			);
		}
		// tail fan rooted at the last joint
		const ta = dir(SPINE - 2);
		const tl = len * 0.1;
		const tx = pts[(SPINE - 1) * 2];
		const ty = pts[(SPINE - 1) * 2 + 1];
		put(
			tx - Math.cos(ta) * tl,
			ty - Math.sin(ta) * tl,
			ta,
			2,
			tl,
			tl,
			k.seed,
			1,
			0,
			0,
			0,
			k.variety
		);
		// body, tail end first so the head sits on top
		for (let s = SEGMENTS - 1; s >= 0; s--) {
			const ax = pts[s * 2];
			const ay = pts[s * 2 + 1];
			const bx = pts[(s + 1) * 2];
			const by = pts[(s + 1) * 2 + 1];
			let cx = (ax + bx) / 2;
			let cy = (ay + by) / 2;
			const ang = Math.atan2(ay - by, ax - bx);
			const hw = WIDTH[s] * len;
			// generous overlap so the chain reads as one smooth body, not beads
			let hl = seg * 1.2;
			if (s === 0) {
				// rounder snout
				hl = seg * 0.9;
				cx += Math.cos(ang) * seg * 0.05;
				cy += Math.sin(ang) * seg * 0.05;
			}
			const ub = (s + 0.5) / SEGMENTS;
			put(cx, cy, ang, 0, hl, hw, k.seed, ub, hl / len, WIDTH[s] / WIDTH_MAX, 0, k.variety);
		}
	}
	return n;
}
