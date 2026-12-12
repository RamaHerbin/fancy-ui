/**
 * Pure logic for SmokedDialog: the rise of the pane, as a CSS easing sampled
 * from a damped spring, and the moment it lands (when the rim catches light).
 *
 * The pane rises from a little below its place on a spring with a slight
 * overshoot. A CSS `linear()` easing carries the spring's curve, so the
 * compositor runs the rise; the wrapper falls back to a fixed curve where
 * `linear()` is not supported. No DOM, no framework, no glass engine.
 * Byte-identical in the three framework trees.
 */

/** Rise: frequency (Hz) and damping ratio. A slight overshoot, then rest. */
export const SMOKED_DIALOG_RISE_FREQUENCY = 2.1;
export const SMOKED_DIALOG_RISE_DAMPING = 0.66;
/** How far below its place the pane starts, CSS px. */
export const SMOKED_DIALOG_RISE_DISTANCE = 28;
/** Scale the pane starts from. */
export const SMOKED_DIALOG_RISE_SCALE = 0.96;
/** Points sampled along the spring for the `linear()` easing. */
export const SMOKED_DIALOG_EASING_SAMPLES = 48;
/** The easing used where `linear()` is not supported: an overshooting curve. */
export const SMOKED_DIALOG_FALLBACK_EASING = "cubic-bezier(0.34, 1.32, 0.64, 1)";
/** How far the pane sinks as it leaves, CSS px, and the scale it leaves at. */
export const SMOKED_DIALOG_EXIT_DISTANCE = 10;
export const SMOKED_DIALOG_EXIT_SCALE = 0.98;
/** How long the rim holds the light it catches on landing, ms. */
export const SMOKED_DIALOG_LANDING_HOLD_MS = 280;

/** A spring counts as settled once it stays this close to its target. */
const SETTLE_EPSILON = 0.002;

/** Step response of a damped spring from 0 toward 1 after `t` seconds (closed form). */
export function smokedDialogSpring(t: number, frequency: number, damping: number): number {
	if (!(t > 0)) return 0;
	const w = 2 * Math.PI * Math.max(frequency, 1e-3);
	const z = Math.max(damping, 0);
	if (Math.abs(z - 1) < 1e-6) return 1 - Math.exp(-w * t) * (1 + w * t);
	if (z < 1) {
		const wd = w * Math.sqrt(1 - z * z);
		return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
	}
	const r = Math.sqrt(z * z - 1);
	const s1 = -w * (z - r);
	const s2 = -w * (z + r);
	return 1 + (s2 * Math.exp(s1 * t) - s1 * Math.exp(s2 * t)) / (s1 - s2);
}

/** Length of the rise, ms: until the spring stays within SETTLE_EPSILON of rest. */
export function smokedDialogRiseDuration(
	frequency = SMOKED_DIALOG_RISE_FREQUENCY,
	damping = SMOKED_DIALOG_RISE_DAMPING
): number {
	const step = 1 / 240;
	let last = 0;
	for (let t = 0; t <= 6; t += step) {
		if (Math.abs(1 - smokedDialogSpring(t, frequency, damping)) > SETTLE_EPSILON) last = t;
	}
	return Math.round((last + step) * 1000);
}

/**
 * When the pane first reaches its place, ms into the rise: where it lands
 * before the overshoot, and where the rim catches the light.
 */
export function smokedDialogLandingMs(
	frequency = SMOKED_DIALOG_RISE_FREQUENCY,
	damping = SMOKED_DIALOG_RISE_DAMPING
): number {
	const step = 1 / 1000;
	for (let t = 0; t <= 6; t += step) {
		if (smokedDialogSpring(t, frequency, damping) >= 1) return Math.round(t * 1000);
	}
	return smokedDialogRiseDuration(frequency, damping);
}

/**
 * The rise as a CSS `linear()` easing over its whole duration: progress 0 → 1
 * with the overshoot kept (values above 1).
 */
export function smokedDialogRiseEasing(
	frequency = SMOKED_DIALOG_RISE_FREQUENCY,
	damping = SMOKED_DIALOG_RISE_DAMPING,
	samples = SMOKED_DIALOG_EASING_SAMPLES
): string {
	const n = Math.max(Math.round(samples), 2);
	const total = smokedDialogRiseDuration(frequency, damping) / 1000;
	const points: string[] = [];
	for (let i = 0; i < n; i++) {
		const share = i / (n - 1);
		const v = i === n - 1 ? 1 : smokedDialogSpring(share * total, frequency, damping);
		points.push(`${+v.toFixed(4)} ${+(share * 100).toFixed(2)}%`);
	}
	return `linear(${points.join(", ")})`;
}

/** The transform the pane rises from. */
export function smokedDialogRiseFrom(): string {
	return `translateY(${SMOKED_DIALOG_RISE_DISTANCE}px) scale(${SMOKED_DIALOG_RISE_SCALE})`;
}

/** The transform the pane leaves toward. */
export function smokedDialogExitTo(): string {
	return `translateY(${SMOKED_DIALOG_EXIT_DISTANCE}px) scale(${SMOKED_DIALOG_EXIT_SCALE})`;
}
