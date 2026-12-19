/** A damped spring on one number. Semi-implicit Euler, sub-stepped for stability. */
export interface Spring {
	x: number;
	v: number;
}

export function spring(x: number): Spring {
	return { x, v: 0 };
}

/**
 * Pull `s` toward `target`. `stiffness` in 1/s², `zeta` is the damping ratio
 * (1 = critical, below 1 overshoots a little, which reads as mass).
 */
export function stepSpring(
	s: Spring,
	target: number,
	dtMs: number,
	stiffness: number,
	zeta: number
): void {
	const damping = 2 * zeta * Math.sqrt(stiffness);
	let left = Math.min(dtMs, 64) / 1000;
	while (left > 0) {
		const h = Math.min(left, 1 / 240);
		s.v += (stiffness * (target - s.x) - damping * s.v) * h;
		s.x += s.v * h;
		left -= h;
	}
}

export function snap(s: Spring, target: number): void {
	s.x = target;
	s.v = 0;
}
