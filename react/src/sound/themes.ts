/**
 * Sound themes — pure data plus a validator.
 *
 * `FANCY_SOUND_THEME` is the FancyUI palette: short tactile taps (one
 * oscillator, a fast downward pitch sweep under an exponential decay) and a
 * quiet sine bell kept for success. No noise, no held notes. Ascending pairs
 * and sweeps read as positive/open, descending ones as negative/close.
 *
 * `ROUND_SOUND_THEME` is the softer alternative: low-mid bodies with a few
 * milliseconds of attack, a pitch that lands, overshoots and springs back, a
 * faint low-passed noise contact under gesture cues, and nothing above a few
 * kHz. Paired cues (on/off, open/close) are the same gesture mirrored.
 */

import {
	SOUND_CUES,
	SOUND_LIMITS,
	type CueRecipe,
	type SoundCue,
	type SoundEnvelope,
	type SoundNoiseLayer,
	type SoundOscillatorLayer,
	type SoundThemeDefinition,
	type SoundThemeName,
} from "./types.js";

function exp(attack: number, decay: number, sustain: number, release: number): SoundEnvelope {
	return { attack, decay, sustain, release, curve: "exponential" };
}

function deepFreeze<T>(value: T): T {
	if (value && typeof value === "object" && !Object.isFrozen(value)) {
		for (const key of Object.keys(value as Record<string, unknown>)) {
			deepFreeze((value as Record<string, unknown>)[key]);
		}
		Object.freeze(value);
	}
	return value;
}

/**
 * A tap: one oscillator whose pitch falls a couple of octaves over the whole
 * decay while its level falls off exponentially. That fast, the ear hears no
 * note, only a soft knock. Every gesture cue below is built from taps.
 */
function tap(
	frequency: number,
	frequencyEnd: number,
	gain: number,
	decay: number,
	extra: Partial<SoundOscillatorLayer> = {}
): SoundOscillatorLayer {
	return {
		kind: "oscillator",
		wave: "triangle",
		frequency,
		frequencyEnd,
		glide: 2 + decay,
		gain,
		envelope: exp(2, decay, 0, 8),
		duration: 2 + decay + 8,
		...extra,
	};
}

/** A quiet sine bell that rings out, reserved for outcomes (success). */
function bell(frequency: number, gain: number, decay: number, delay = 0): SoundOscillatorLayer {
	return {
		kind: "oscillator",
		wave: "sine",
		frequency,
		gain,
		envelope: exp(2, decay, 0, 10),
		duration: 2 + decay + 10,
		delay,
	};
}

const FANCY_CUES: Record<SoundCue, CueRecipe> = {
	// Bright and tiny: present under the pointer, gone before it registers as a sound.
	hover: {
		layers: [tap(1680, 420, 0.5, 10, { wave: "sine" })],
	},
	// The reference cue every other one is tuned against.
	press: {
		layers: [tap(850, 160, 0.8, 18)],
	},
	"toggle-on": {
		layers: [tap(700, 150, 0.6, 16), tap(1100, 240, 0.6, 16, { delay: 45 })],
	},
	"toggle-off": {
		layers: [tap(1100, 240, 0.55, 16), tap(700, 150, 0.55, 16, { delay: 45 })],
	},
	// Rising and falling sine sweeps: direction tells open from close.
	open: {
		layers: [
			tap(420, 1260, 0.45, 34, { wave: "sine", glide: 24 }),
			tap(850, 160, 0.35, 14, { delay: 4 }),
		],
	},
	close: {
		layers: [
			tap(1260, 380, 0.4, 34, { wave: "sine", glide: 24 }),
			tap(700, 140, 0.35, 14, { delay: 26 }),
		],
	},
	select: {
		layers: [tap(1150, 230, 0.7, 14)],
	},
	success: {
		layers: [tap(850, 160, 0.6, 18), bell(1046.5, 0.22, 110, 30), bell(1568, 0.18, 140, 90)],
	},
	error: {
		layers: [
			tap(320, 120, 0.3, 40, { filter: { type: "lowpass", frequency: 1600 } }),
			tap(240, 95, 0.3, 50, { delay: 95, filter: { type: "lowpass", frequency: 1600 } }),
		],
	},
	tick: {
		layers: [tap(2700, 675, 0.3, 8, { wave: "sine" })],
	},
	copy: {
		layers: [tap(1300, 260, 0.6, 14), tap(1800, 360, 0.55, 14, { delay: 40 })],
	},
};

export const FANCY_SOUND_THEME: SoundThemeDefinition = deepFreeze({
	name: "fancy",
	cues: FANCY_CUES,
});

/**
 * A rounded body: a low-mid oscillator with a soft attack whose pitch falls
 * (or rises) to a landing note, overshoots it, and springs back a little,
 * under an exponential decay. Triangle bodies sit behind a low-pass that
 * closes as the pitch lands, so only a trace of their third harmonic is left.
 */
function body(
	frequency: number,
	frequencyEnd: number,
	frequencyRebound: number,
	gain: number,
	shape: {
		glide: number;
		rebound: number;
		attack?: number;
		decay: number;
		delay?: number;
		wave?: "sine" | "triangle";
		/** Low-pass cutoff at the start and the end of the layer, triangle bodies only. */
		cutoff?: [number, number];
	}
): SoundOscillatorLayer {
	const attack = shape.attack ?? 5;
	const release = 10;
	const duration = attack + shape.decay + release;
	const wave = shape.wave ?? "triangle";
	const layer: SoundOscillatorLayer = {
		kind: "oscillator",
		wave,
		frequency,
		frequencyEnd,
		glide: shape.glide,
		frequencyRebound,
		rebound: Math.min(shape.rebound, duration - shape.glide),
		gain,
		envelope: exp(attack, shape.decay, 0, release),
		duration,
	};
	if (shape.delay) layer.delay = shape.delay;
	if (wave === "triangle") {
		const [from, to] = shape.cutoff ?? [frequency * 2, frequencyEnd * 2];
		layer.filter = { type: "lowpass", frequency: from, frequencyEnd: to, q: 0.5 };
	}
	return layer;
}

/**
 * The contact under a body: a few milliseconds of low-passed noise, felt more
 * than heard, well below the body it starts with.
 */
function thud(gain: number, cutoff = 700, delay = 0): SoundNoiseLayer {
	const layer: SoundNoiseLayer = {
		kind: "noise",
		gain,
		envelope: exp(2, 12, 0, 8),
		duration: 22,
		filter: { type: "lowpass", frequency: cutoff, q: 0.7 },
	};
	if (delay) layer.delay = delay;
	return layer;
}

const ROUND_CUES: Record<SoundCue, CueRecipe> = {
	// Pointer cues: pure sine, no contact, a small fall that settles. Light, not quiet.
	hover: {
		layers: [
			body(660, 520, 545, 0.55, { glide: 8, rebound: 14, attack: 4, decay: 24, wave: "sine" }),
		],
	},
	// The reference: a fall onto E4 with a spring back and a felt contact.
	press: {
		layers: [body(560, 330, 352, 0.6, { glide: 12, rebound: 20, decay: 52 }), thud(0.5)],
	},
	// One gesture each way between G4 and D5: on stretches up, off drops down.
	"toggle-on": {
		layers: [body(392, 622, 587, 0.55, { glide: 20, rebound: 22, decay: 60 }), thud(0.4)],
	},
	"toggle-off": {
		layers: [body(587, 370, 392, 0.55, { glide: 20, rebound: 22, decay: 60 }), thud(0.4)],
	},
	// The toggle gesture slowed down: E4 up to B4 and back, softer edge.
	open: {
		layers: [body(330, 523, 494, 0.5, { glide: 34, rebound: 30, attack: 7, decay: 80 }), thud(0.3)],
	},
	close: {
		layers: [body(494, 311, 330, 0.5, { glide: 34, rebound: 30, attack: 7, decay: 80 }), thud(0.3)],
	},
	// A press set higher and shorter, landing on A4.
	select: {
		layers: [body(700, 440, 466, 0.61, { glide: 10, rebound: 18, decay: 46 }), thud(0.35, 900)],
	},
	// Outcomes are two bodies: a fifth up (G4, D5) or a minor third down (C4, A3).
	success: {
		layers: [
			body(440, 392, 400, 0.34, { glide: 10, rebound: 20, decay: 70 }),
			body(660, 587, 598, 0.31, { glide: 10, rebound: 24, decay: 150, delay: 85 }),
			thud(0.22),
		],
	},
	error: {
		layers: [
			body(392, 262, 277, 0.37, { glide: 16, rebound: 26, decay: 70, cutoff: [700, 500] }),
			body(330, 220, 233, 0.37, {
				glide: 16,
				rebound: 26,
				decay: 90,
				delay: 105,
				cutoff: [600, 420],
			}),
			thud(0.27, 600),
		],
	},
	tick: {
		layers: [
			body(820, 660, 690, 0.6, { glide: 6, rebound: 10, attack: 4, decay: 16, wave: "sine" }),
		],
	},
	// Two quick bodies a fourth apart (A4, D5): done, and done again.
	copy: {
		layers: [
			body(560, 440, 460, 0.45, { glide: 8, rebound: 14, decay: 34 }),
			body(760, 587, 610, 0.42, { glide: 8, rebound: 16, decay: 44, delay: 50 }),
			thud(0.35),
		],
	},
};

export const ROUND_SOUND_THEME: SoundThemeDefinition = deepFreeze({
	name: "round",
	cues: ROUND_CUES,
});

export const SOUND_THEMES: Readonly<Record<SoundThemeName, SoundThemeDefinition>> = Object.freeze({
	fancy: FANCY_SOUND_THEME,
	round: ROUND_SOUND_THEME,
});

/** Falls back to the fancy theme for unknown names (runtime safety for stored prefs). */
export function getSoundTheme(name: SoundThemeName): SoundThemeDefinition {
	return SOUND_THEMES[name] ?? FANCY_SOUND_THEME;
}

const VALID_WAVES = new Set(["sine", "triangle", "square", "sawtooth"]);
const VALID_FILTERS = new Set(["lowpass", "highpass", "bandpass", "notch", "peaking"]);

/**
 * Returns human-readable problems; [] when valid. Checks: every cue present, ≥1
 * layer, all numbers finite/non-negative, gains ≤ 1, sustain 0..1,
 * duration ≥ attack+decay+release, layer ≤ SOUND_LIMITS.MAX_LAYER_MS, whole-cue
 * span (max(delay+duration)) ≤ 120ms except success/error ≤ 300ms, and a
 * pitch rebound that has a glide to follow and fits after it.
 */
export function validateSoundTheme(theme: SoundThemeDefinition): string[] {
	const problems: string[] = [];

	for (const cue of SOUND_CUES) {
		const recipe = theme.cues[cue];
		if (!recipe || !recipe.layers || recipe.layers.length === 0) {
			problems.push(`${cue}: missing recipe or no layers`);
			continue;
		}

		if (recipe.gain != null) {
			if (!Number.isFinite(recipe.gain) || recipe.gain < 0) {
				problems.push(`${cue}: recipe gain must be a finite number >= 0`);
			} else if (recipe.gain > 1) {
				problems.push(`${cue}: recipe gain must be <= 1`);
			}
		}

		let maxSpan = 0;

		recipe.layers.forEach((layer, index) => {
			const label = `${cue}[${index}]`;
			const delay = layer.delay ?? 0;

			const numericFields: Array<[string, number]> = [
				["gain", layer.gain],
				["duration", layer.duration],
				["delay", delay],
				["envelope.attack", layer.envelope.attack],
				["envelope.decay", layer.envelope.decay],
				["envelope.sustain", layer.envelope.sustain],
				["envelope.release", layer.envelope.release],
			];
			for (const [field, value] of numericFields) {
				if (!Number.isFinite(value) || value < 0) {
					problems.push(`${label}: ${field} must be a finite number >= 0`);
				}
			}

			if (Number.isFinite(layer.gain) && layer.gain > 1) {
				problems.push(`${label}: gain must be <= 1`);
			}
			if (
				Number.isFinite(layer.envelope.sustain) &&
				(layer.envelope.sustain < 0 || layer.envelope.sustain > 1)
			) {
				problems.push(`${label}: envelope.sustain must be between 0 and 1`);
			}

			if (
				layer.envelope.curve != null &&
				layer.envelope.curve !== "linear" &&
				layer.envelope.curve !== "exponential"
			) {
				problems.push(`${label}: invalid envelope.curve "${layer.envelope.curve}"`);
			}

			const requiredSpan = layer.envelope.attack + layer.envelope.decay + layer.envelope.release;
			if (Number.isFinite(layer.duration) && layer.duration < requiredSpan) {
				problems.push(`${label}: duration must be >= attack + decay + release`);
			}
			if (Number.isFinite(layer.duration) && layer.duration > SOUND_LIMITS.MAX_LAYER_MS) {
				problems.push(`${label}: duration must be <= ${SOUND_LIMITS.MAX_LAYER_MS}ms`);
			}

			if (layer.kind === "oscillator") {
				if (!VALID_WAVES.has(layer.wave)) {
					problems.push(`${label}: invalid wave "${layer.wave}"`);
				}
				if (!Number.isFinite(layer.frequency) || layer.frequency <= 0) {
					problems.push(`${label}: frequency must be a finite number > 0`);
				}
				if (
					layer.frequencyEnd != null &&
					(!Number.isFinite(layer.frequencyEnd) || layer.frequencyEnd <= 0)
				) {
					problems.push(`${label}: frequencyEnd must be a finite number > 0`);
				}
				if (
					layer.glide != null &&
					(!Number.isFinite(layer.glide) ||
						layer.glide <= 0 ||
						(Number.isFinite(layer.duration) && layer.glide > layer.duration))
				) {
					problems.push(`${label}: glide must be a finite number > 0 and <= duration`);
				}
				if (layer.frequencyRebound != null) {
					if (!Number.isFinite(layer.frequencyRebound) || layer.frequencyRebound <= 0) {
						problems.push(`${label}: frequencyRebound must be a finite number > 0`);
					} else if (layer.frequencyEnd == null) {
						problems.push(`${label}: frequencyRebound needs frequencyEnd`);
					}
				}
				if (layer.rebound != null) {
					const glideMs = layer.glide ?? layer.duration;
					if (
						!Number.isFinite(layer.rebound) ||
						layer.rebound <= 0 ||
						(Number.isFinite(glideMs) && glideMs + layer.rebound > layer.duration)
					) {
						problems.push(
							`${label}: rebound must be a finite number > 0 and glide + rebound <= duration`
						);
					}
				}
				if (layer.detune != null && !Number.isFinite(layer.detune)) {
					problems.push(`${label}: detune must be a finite number`);
				}
			}

			if (layer.filter) {
				if (!VALID_FILTERS.has(layer.filter.type)) {
					problems.push(`${label}: invalid filter type "${layer.filter.type}"`);
				}
				if (!Number.isFinite(layer.filter.frequency) || layer.filter.frequency <= 0) {
					problems.push(`${label}: filter frequency must be a finite number > 0`);
				}
				if (
					layer.filter.frequencyEnd != null &&
					(!Number.isFinite(layer.filter.frequencyEnd) || layer.filter.frequencyEnd <= 0)
				) {
					problems.push(`${label}: filter frequencyEnd must be a finite number > 0`);
				}
				if (layer.filter.q != null && !Number.isFinite(layer.filter.q)) {
					problems.push(`${label}: filter q must be a finite number`);
				}
			}

			if (Number.isFinite(delay) && Number.isFinite(layer.duration)) {
				maxSpan = Math.max(maxSpan, delay + layer.duration);
			}
		});

		const spanLimit = cue === "success" || cue === "error" ? 300 : 120;
		if (maxSpan > spanLimit) {
			problems.push(`${cue}: total span ${maxSpan}ms exceeds ${spanLimit}ms limit`);
		}
	}

	return problems;
}
