/** A 1-D spring state. `zeta = 1` is critically damped: fastest settle, no overshoot. */
export interface Spring {
	x: number;
	v: number;
}

export function spring(x = 0): Spring {
	return { x, v: 0 };
}

/** Semi-implicit Euler, sub-stepped so stiff springs stay stable on slow frames. */
export function stepSpring(s: Spring, target: number, k: number, zeta: number, dtSec: number) {
	const steps = Math.max(1, Math.ceil(dtSec / (1 / 120)));
	const h = dtSec / steps;
	const c = 2 * zeta * Math.sqrt(k);
	for (let i = 0; i < steps; i++) {
		const a = -k * (s.x - target) - c * s.v;
		s.v += a * h;
		s.x += s.v * h;
	}
	return Math.abs(s.v) + Math.abs(s.x - target);
}

export function clamp01(t: number) {
	return t < 0 ? 0 : t > 1 ? 1 : t;
}

export function smoothstep(a: number, b: number, t: number) {
	const x = clamp01((t - a) / (b - a));
	return x * x * (3 - 2 * x);
}

function parseHex(hex: string): [number, number, number] {
	const n = Number.parseInt(hex.slice(1, 7), 16);
	return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [239, 230, 210];
}

export function mixHex(a: string, b: string, t: number) {
	const ca = parseHex(a);
	const cb = parseHex(b);
	const u = clamp01(t);
	const c = ca.map((v, i) => Math.round(v + (cb[i] - v) * u));
	return `rgb(${c[0]},${c[1]},${c[2]})`;
}
