/**
 * A row of equal pendulums whose bobs just touch at rest.
 *
 * Units: string length = 1, so `spacing` is ball diameter / string length and a
 * bob's horizontal position is `i * spacing + sin(theta)`. Angles are radians,
 * positive to the right. Integration is semi-implicit Euler on fixed substeps;
 * contacts are resolved with sequential velocity exchanges (equal masses), swept
 * in both directions until the chain is quiet, which is what makes a strike on
 * one end come out of the other end in the same frame.
 */
export interface CradleParams {
	/** natural angular frequency of one pendulum, rad/s */
	omega0: number;
	/** linear air drag, 1/s */
	drag: number;
	/** coefficient of restitution between bobs, 0..1 */
	restitution: number;
	/** ball diameter / string length */
	spacing: number;
}

const SUBSTEP = 1 / 1000;
const REST_ANGLE = 2e-4;
const REST_SPEED = 2e-3;

export class Cradle {
	readonly n: number;
	readonly theta: Float64Array;
	readonly omega: Float64Array;
	/** index of a bob held by the pointer, or -1 */
	held = -1;

	constructor(n: number) {
		this.n = n;
		this.theta = new Float64Array(n);
		this.omega = new Float64Array(n);
	}

	reset(): void {
		this.theta.fill(0);
		this.omega.fill(0);
		this.held = -1;
	}

	/** Speed at the bottom of a swing released from rest at `amplitude`. */
	static bottomSpeed(amplitude: number, omega0: number): number {
		return 2 * omega0 * Math.sin(Math.abs(amplitude) / 2);
	}

	/**
	 * Advance by `dt` seconds. `onImpact(strength)` fires once per contact
	 * exchange with the closing speed (rad/s) of that contact.
	 */
	step(dt: number, p: CradleParams, onImpact?: (strength: number) => void): void {
		if (dt <= 0) return;
		const steps = Math.max(1, Math.ceil(dt / SUBSTEP));
		const h = dt / steps;
		const k = p.omega0 * p.omega0;
		for (let s = 0; s < steps; s++) {
			for (let i = 0; i < this.n; i++) {
				if (i === this.held) continue;
				this.omega[i]! += (-k * Math.sin(this.theta[i]!) - p.drag * this.omega[i]!) * h;
				this.theta[i]! += this.omega[i]! * h;
			}
			this.resolve(p, onImpact);
		}
	}

	private resolve(p: CradleParams, onImpact?: (strength: number) => void): void {
		const { theta, omega, n } = this;
		const e = p.restitution;
		const maxPasses = n * 2 + 2;
		for (let pass = 0; pass < maxPasses; pass++) {
			let changed = false;
			const forward = pass % 2 === 0;
			for (let c = 0; c < n - 1; c++) {
				const i = forward ? c : n - 2 - c;
				const j = i + 1;
				const gap = j * p.spacing + Math.sin(theta[j]!) - (i * p.spacing + Math.sin(theta[i]!));
				const over = p.spacing - gap;
				if (over < -1e-7) continue;
				const vi = omega[i]! * Math.cos(theta[i]!);
				const vj = omega[j]! * Math.cos(theta[j]!);
				const closing = vi - vj;
				// keep touching bobs from sinking into each other
				if (over > 1e-5) {
					if (i === this.held) theta[j]! += over;
					else if (j === this.held) theta[i]! -= over;
					else {
						theta[i]! -= over / 2;
						theta[j]! += over / 2;
					}
				}
				if (closing <= 1e-6) continue;
				changed = true;
				if (i === this.held) {
					omega[j] = Math.abs(omega[j]!) * e;
				} else if (j === this.held) {
					omega[i] = -Math.abs(omega[i]!) * e;
				} else {
					const a = omega[i]!;
					const b = omega[j]!;
					omega[i] = ((1 - e) * a + (1 + e) * b) / 2;
					omega[j] = ((1 + e) * a + (1 - e) * b) / 2;
				}
				if (closing > 0.05) onImpact?.(closing);
			}
			if (!changed) break;
		}
	}

	atRest(): boolean {
		if (this.held >= 0) return false;
		for (let i = 0; i < this.n; i++) {
			if (Math.abs(this.theta[i]!) > REST_ANGLE || Math.abs(this.omega[i]!) > REST_SPEED) {
				return false;
			}
		}
		return true;
	}
}
