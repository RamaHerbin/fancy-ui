/**
 * Closed-form damped spring for the smoked-glass engine.
 *
 * State is a value, its velocity and a target. Each step advances the exact
 * analytic solution of `x'' + 2ζω x' + ω² x = 0` (x = value − target) by `dt`,
 * so the motion does not depend on the frame rate. A spring is described by a
 * natural frequency in Hz and a damping ratio ζ: below 1 it overshoots, 1 is
 * critical, above 1 it creeps in without overshoot.
 *
 * Framework-free and DOM-free: nothing here touches a global.
 */

export interface GlassSpring {
	value: number;
	velocity: number;
	target: number;
	/** Natural frequency, Hz. */
	frequency: number;
	/** Damping ratio ζ. */
	damping: number;
}

/** Longest step integrated at once (s): a hidden tab or a long task must not fling. */
export const SPRING_MAX_DT = 1 / 20;
/** Rest when |value − target| is below this … */
export const SPRING_REST_DISTANCE = 1e-3;
/** … and |velocity| below this (units per second). */
export const SPRING_REST_VELOCITY = 1e-2;
/** Lowest damping ratio integrated: an undamped spring would never come to rest. */
export const SPRING_MIN_DAMPING = 0.05;

export function createSpring(value: number, frequency: number, damping: number): GlassSpring {
	return { value, velocity: 0, target: value, frequency, damping };
}

export function springAtRest(s: GlassSpring): boolean {
	return (
		Math.abs(s.value - s.target) < SPRING_REST_DISTANCE &&
		Math.abs(s.velocity) < SPRING_REST_VELOCITY
	);
}

/** Jump to the target and stop. */
export function snapSpring(s: GlassSpring): void {
	s.value = s.target;
	s.velocity = 0;
}

/**
 * Advance by `dt` seconds (clamped to [0, SPRING_MAX_DT]). Snaps and returns
 * false once at rest; returns true while the spring is still moving.
 * A non-finite state or parameter snaps to the target (or stops in place when
 * the target itself is not finite), so a bad input can never keep a loop alive.
 */
export function stepSpring(s: GlassSpring, dt: number): boolean {
	if (!Number.isFinite(s.target)) {
		s.velocity = 0;
		return false;
	}
	if (
		springAtRest(s) ||
		!Number.isFinite(s.value) ||
		!Number.isFinite(s.velocity) ||
		!Number.isFinite(s.frequency) ||
		!Number.isFinite(s.damping)
	) {
		snapSpring(s);
		return false;
	}
	const t = Math.min(Math.max(Number.isFinite(dt) ? dt : 0, 0), SPRING_MAX_DT);
	const w = 2 * Math.PI * Math.max(s.frequency, 1e-3);
	const z = Math.max(s.damping, SPRING_MIN_DAMPING);
	const x0 = s.value - s.target;
	const v0 = s.velocity;
	let x: number;
	let v: number;
	if (z < 1) {
		const wd = w * Math.sqrt(1 - z * z);
		const e = Math.exp(-z * w * t);
		const c = Math.cos(wd * t);
		const sn = Math.sin(wd * t);
		const b = (v0 + z * w * x0) / wd;
		x = e * (x0 * c + b * sn);
		v = e * (b * wd * c - x0 * wd * sn) - z * w * x;
	} else if (z === 1) {
		const e = Math.exp(-w * t);
		const b = v0 + w * x0;
		x = (x0 + b * t) * e;
		v = (b - w * (x0 + b * t)) * e;
	} else {
		const r = Math.sqrt(z * z - 1);
		const r1 = -w * (z - r);
		const r2 = -w * (z + r);
		const c2 = (v0 - r1 * x0) / (r2 - r1);
		const c1 = x0 - c2;
		const e1 = Math.exp(r1 * t);
		const e2 = Math.exp(r2 * t);
		x = c1 * e1 + c2 * e2;
		v = c1 * r1 * e1 + c2 * r2 * e2;
	}
	s.value = s.target + x;
	s.velocity = v;
	if (springAtRest(s)) {
		snapSpring(s);
		return false;
	}
	return true;
}
