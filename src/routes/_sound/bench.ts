/**
 * Helpers for the dev-only sound bench: an editable view of a cue's layers,
 * a theme literal printer, an offline renderer that drives the real engine,
 * and a WAV encoder. Lives under src/routes so it never reaches the package.
 */

import { createSoundEngine } from "$lib/fancy-ui/sound/engine.js";
import { SOUND_THEMES } from "$lib/fancy-ui/sound/themes.js";
import type {
	CueRecipe,
	SoundCue,
	SoundLayer,
	SoundThemeDefinition,
	SoundThemeName,
} from "$lib/fancy-ui/sound/types.js";

/** One knob on the bench. `key` names an EditableLayer field. */
export interface Knob {
	key: keyof EditableLayer;
	label: string;
	min: number;
	max: number;
	step: number;
	unit: string;
}

/**
 * The flat, slider-friendly view of one layer. Duration is derived (attack +
 * decay + release) so a slider can never produce an invalid layer.
 */
export interface EditableLayer {
	kind: "oscillator" | "noise";
	wave: "sine" | "triangle" | "square" | "sawtooth";
	gain: number;
	delay: number;
	attack: number;
	decay: number;
	release: number;
	curve: "linear" | "exponential";
	frequency: number;
	frequencyEnd: number;
	glide: number;
	frequencyRebound: number;
	rebound: number;
	/** 0 means no filter. */
	cutoff: number;
	cutoffEnd: number;
	q: number;
	filterType: "lowpass" | "highpass" | "bandpass" | "notch" | "peaking";
}

export const OSCILLATOR_KNOBS: Knob[] = [
	{ key: "frequency", label: "Pitch start", min: 60, max: 2000, step: 1, unit: "Hz" },
	{ key: "frequencyEnd", label: "Pitch landing", min: 60, max: 2000, step: 1, unit: "Hz" },
	{ key: "glide", label: "Glide", min: 1, max: 120, step: 1, unit: "ms" },
	{ key: "frequencyRebound", label: "Rebound to", min: 0, max: 2000, step: 1, unit: "Hz" },
	{ key: "rebound", label: "Rebound time", min: 1, max: 120, step: 1, unit: "ms" },
	{ key: "attack", label: "Attack", min: 2, max: 30, step: 0.5, unit: "ms" },
	{ key: "decay", label: "Decay", min: 4, max: 250, step: 1, unit: "ms" },
	{ key: "cutoff", label: "Low-pass start", min: 0, max: 6000, step: 10, unit: "Hz" },
	{ key: "cutoffEnd", label: "Low-pass end", min: 0, max: 6000, step: 10, unit: "Hz" },
	{ key: "gain", label: "Level", min: 0, max: 1, step: 0.01, unit: "" },
	{ key: "delay", label: "Delay", min: 0, max: 200, step: 1, unit: "ms" },
];

export const NOISE_KNOBS: Knob[] = [
	{ key: "gain", label: "Noise level", min: 0, max: 1, step: 0.01, unit: "" },
	{ key: "cutoff", label: "Low-pass", min: 0, max: 4000, step: 10, unit: "Hz" },
	{ key: "attack", label: "Attack", min: 2, max: 20, step: 0.5, unit: "ms" },
	{ key: "decay", label: "Decay", min: 2, max: 80, step: 1, unit: "ms" },
	{ key: "delay", label: "Delay", min: 0, max: 200, step: 1, unit: "ms" },
];

export function toEditable(layer: SoundLayer): EditableLayer {
	const osc = layer.kind === "oscillator" ? layer : null;
	return {
		kind: layer.kind,
		wave: osc?.wave ?? "sine",
		gain: layer.gain,
		delay: layer.delay ?? 0,
		attack: layer.envelope.attack,
		decay: layer.envelope.decay,
		release: layer.envelope.release,
		curve: layer.envelope.curve ?? "linear",
		frequency: osc?.frequency ?? 440,
		frequencyEnd: osc?.frequencyEnd ?? osc?.frequency ?? 440,
		glide: osc?.glide ?? (osc?.frequencyEnd != null ? layer.duration : 1),
		frequencyRebound: osc?.frequencyRebound ?? 0,
		rebound: osc?.rebound ?? 0,
		cutoff: layer.filter?.frequency ?? 0,
		cutoffEnd: layer.filter?.frequencyEnd ?? layer.filter?.frequency ?? 0,
		q: layer.filter?.q ?? 0.7,
		filterType: layer.filter?.type ?? "lowpass",
	};
}

const round = (value: number, digits = 2): number => {
	const f = 10 ** digits;
	return Math.round(value * f) / f;
};

/** Rebuilds a valid layer from the editable view (duration and limits derived). */
export function fromEditable(e: EditableLayer): SoundLayer {
	const attack = Math.max(2, e.attack);
	const release = Math.max(8, e.release);
	const decay = Math.max(0, e.decay);
	const duration = round(attack + decay + release);
	const envelope = { attack, decay, sustain: 0, release, curve: e.curve };
	const base = {
		gain: round(Math.min(1, Math.max(0, e.gain))),
		envelope,
		duration,
		...(e.delay > 0 ? { delay: round(e.delay) } : {}),
		...(e.cutoff > 0
			? {
					filter: {
						type: e.filterType,
						frequency: round(e.cutoff),
						...(e.cutoffEnd > 0 && e.cutoffEnd !== e.cutoff
							? { frequencyEnd: round(e.cutoffEnd) }
							: {}),
						q: round(e.q),
					},
				}
			: {}),
	};
	if (e.kind === "noise") return { kind: "noise", ...base };
	const sweeps = e.frequencyEnd !== e.frequency;
	const glide = round(Math.min(Math.max(1, e.glide), duration));
	const room = duration - glide;
	const rebounds = sweeps && e.frequencyRebound > 0 && room > 0;
	return {
		kind: "oscillator",
		wave: e.wave,
		frequency: round(e.frequency),
		...(sweeps ? { frequencyEnd: round(e.frequencyEnd), glide } : {}),
		...(rebounds
			? {
					frequencyRebound: round(e.frequencyRebound),
					rebound: round(Math.min(Math.max(1, e.rebound || room), room)),
				}
			: {}),
		...base,
	};
}

export function recipeFromEditable(layers: EditableLayer[], gain?: number): CueRecipe {
	return { layers: layers.map(fromEditable), ...(gain != null && gain !== 1 ? { gain } : {}) };
}

/** A theme literal for one cue, ready to paste into a `Record<SoundCue, CueRecipe>`. */
export function recipeLiteral(cue: SoundCue, recipe: CueRecipe): string {
	const key = /^[a-z]+$/.test(cue) ? cue : JSON.stringify(cue);
	const json = JSON.stringify(recipe, null, "\t");
	const literal = json.replace(/^(\s*)"([A-Za-z]+)":/gm, "$1$2:");
	return `${key}: ${literal},`;
}

export function withCue(
	base: SoundThemeDefinition,
	cue: SoundCue,
	recipe: CueRecipe
): SoundThemeDefinition {
	return { name: base.name, cues: { ...base.cues, [cue]: recipe } };
}

export function namedTheme(name: SoundThemeName): SoundThemeDefinition {
	return SOUND_THEMES[name];
}

export const RENDER_SAMPLE_RATE = 48000;

/**
 * Renders one cue offline through the real engine and its output chain. The
 * chain is built a second before the cue, as it is in a page where sound was
 * switched on earlier, so the limiter has settled; that lead-in is cut off.
 */
export async function renderCue(
	theme: SoundThemeDefinition,
	cue: SoundCue,
	volume = 0.5
): Promise<Float32Array> {
	const lead = 1;
	const tail = 0.5;
	const sr = RENDER_SAMPLE_RATE;
	const offline = new OfflineAudioContext(1, Math.round(sr * (lead + tail)), sr);
	const context = new Proxy(offline, {
		get(target, prop) {
			// The engine only schedules on a running context; an offline one
			// reports "suspended" until it renders.
			if (prop === "state") return "running";
			const value = Reflect.get(target, prop, target) as unknown;
			return typeof value === "function" ? value.bind(target) : value;
		},
	}) as unknown as AudioContext;
	const engine = createSoundEngine({
		getContext: () => context,
		canCreateContext: () => true,
		theme,
		masterVolume: volume,
	});
	await engine.unlock();
	let played = false;
	void offline.suspend(lead).then(() => {
		played = engine.play(cue);
		void offline.resume();
	});
	const buffer = await offline.startRendering();
	if (!played) throw new Error(engine.lastError ?? `could not render ${cue}`);
	const data = buffer.getChannelData(0).subarray(Math.round(lead * sr));
	// Trim trailing silence, keeping 20 ms after the last audible sample.
	let end = data.length - 1;
	while (end > 0 && Math.abs(data[end] ?? 0) < 1e-5) end--;
	return data.slice(0, Math.min(data.length, end + Math.round(0.02 * sr)));
}

/** 16-bit PCM mono WAV, as a file. */
export function encodeWav(samples: Float32Array, sampleRate = RENDER_SAMPLE_RATE): Blob {
	return new Blob([encodeWavBytes(samples, sampleRate)], { type: "audio/wav" });
}

/** 16-bit PCM mono WAV bytes. */
export function encodeWavBytes(
	samples: Float32Array,
	sampleRate = RENDER_SAMPLE_RATE
): ArrayBuffer {
	const bytes = new ArrayBuffer(44 + samples.length * 2);
	const view = new DataView(bytes);
	const text = (offset: number, value: string) => {
		for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
	};
	text(0, "RIFF");
	view.setUint32(4, 36 + samples.length * 2, true);
	text(8, "WAVE");
	text(12, "fmt ");
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true);
	view.setUint16(22, 1, true);
	view.setUint32(24, sampleRate, true);
	view.setUint32(28, sampleRate * 2, true);
	view.setUint16(32, 2, true);
	view.setUint16(34, 16, true);
	text(36, "data");
	view.setUint32(40, samples.length * 2, true);
	for (let i = 0; i < samples.length; i++) {
		const s = Math.max(-1, Math.min(1, samples[i] ?? 0));
		view.setInt16(44 + i * 2, Math.round(s * 32767), true);
	}
	return bytes;
}
