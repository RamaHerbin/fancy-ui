import { describe, expect, it } from "vitest";
import {
	DEFAULT_SOUND_PREFERENCES,
	SOUND_CUES,
	SOUND_LIMITS,
	type SoundThemeDefinition,
} from "./types.js";
import {
	FANCY_SOUND_THEME,
	ROUND_SOUND_THEME,
	SOUND_THEMES,
	getSoundTheme,
	validateSoundTheme,
} from "./themes.js";

function cloneTheme(): SoundThemeDefinition {
	return JSON.parse(JSON.stringify(FANCY_SOUND_THEME)) as SoundThemeDefinition;
}

describe("FANCY_SOUND_THEME", () => {
	it("defines all 11 cues", () => {
		expect(Object.keys(FANCY_SOUND_THEME.cues).sort()).toEqual([...SOUND_CUES].sort());
		expect(Object.keys(FANCY_SOUND_THEME.cues)).toHaveLength(11);
	});

	it("is valid per the validator", () => {
		expect(validateSoundTheme(FANCY_SOUND_THEME)).toEqual([]);
	});

	it("is frozen (name, cues map, and every layer)", () => {
		expect(Object.isFrozen(FANCY_SOUND_THEME)).toBe(true);
		expect(Object.isFrozen(FANCY_SOUND_THEME.cues)).toBe(true);
		expect(Object.isFrozen(FANCY_SOUND_THEME.cues.hover)).toBe(true);
		expect(Object.isFrozen(FANCY_SOUND_THEME.cues.hover.layers)).toBe(true);
		expect(Object.isFrozen(FANCY_SOUND_THEME.cues.hover.layers[0])).toBe(true);
		expect(Object.isFrozen(FANCY_SOUND_THEME.cues.hover.layers[0]!.envelope)).toBe(true);
		const mutate = (): void => {
			FANCY_SOUND_THEME.cues.hover.layers[0]!.gain = 1;
		};
		expect(mutate).toThrow();
	});

	it("keeps every layer within SOUND_LIMITS.MAX_LAYER_MS", () => {
		for (const cue of SOUND_CUES) {
			for (const layer of FANCY_SOUND_THEME.cues[cue].layers) {
				expect(layer.duration).toBeLessThanOrEqual(SOUND_LIMITS.MAX_LAYER_MS);
			}
		}
	});

	it("keeps success/error spans within 300ms and other cues within 120ms", () => {
		for (const cue of SOUND_CUES) {
			const span = Math.max(
				...FANCY_SOUND_THEME.cues[cue].layers.map((layer) => (layer.delay ?? 0) + layer.duration)
			);
			const limit = cue === "success" || cue === "error" ? 300 : 120;
			expect(span).toBeLessThanOrEqual(limit);
		}
	});
});

describe("SOUND_THEMES / getSoundTheme", () => {
	it("registers fancy under SOUND_THEMES", () => {
		expect(SOUND_THEMES.fancy).toBe(FANCY_SOUND_THEME);
	});

	it("returns the named theme", () => {
		expect(getSoundTheme("fancy")).toBe(FANCY_SOUND_THEME);
	});

	it("falls back to fancy for unknown theme names", () => {
		expect(getSoundTheme("does-not-exist" as never)).toBe(FANCY_SOUND_THEME);
	});
});

describe("validateSoundTheme", () => {
	it("reports a missing cue", () => {
		const theme = cloneTheme();
		delete (theme.cues as Partial<typeof theme.cues>).hover;
		const problems = validateSoundTheme(theme);
		expect(problems.some((p) => p.includes("hover"))).toBe(true);
	});

	it("reports an empty layers array", () => {
		const theme = cloneTheme();
		theme.cues.press.layers = [];
		const problems = validateSoundTheme(theme);
		expect(problems.some((p) => p.includes("press"))).toBe(true);
	});

	it("reports a layer gain above 1", () => {
		const theme = cloneTheme();
		theme.cues.hover.layers[0]!.gain = 1.5;
		const problems = validateSoundTheme(theme);
		expect(problems.some((p) => p.includes("gain must be <= 1"))).toBe(true);
	});

	it("reports a recipe gain above 1", () => {
		const theme = cloneTheme();
		theme.cues.hover.gain = 2;
		const problems = validateSoundTheme(theme);
		expect(problems.some((p) => p.includes("recipe gain must be <= 1"))).toBe(true);
	});

	it("reports a negative or non-finite number", () => {
		const theme = cloneTheme();
		theme.cues.hover.layers[0]!.envelope.attack = -1;
		expect(validateSoundTheme(theme).length).toBeGreaterThan(0);

		const theme2 = cloneTheme();
		theme2.cues.hover.layers[0]!.duration = Number.NaN;
		expect(validateSoundTheme(theme2).length).toBeGreaterThan(0);
	});

	it("reports sustain out of 0..1", () => {
		const theme = cloneTheme();
		theme.cues.hover.layers[0]!.envelope.sustain = 1.2;
		const problems = validateSoundTheme(theme);
		expect(problems.some((p) => p.includes("sustain"))).toBe(true);
	});

	it("reports duration shorter than attack+decay+release", () => {
		const theme = cloneTheme();
		theme.cues.hover.layers[0]!.duration = 1;
		const problems = validateSoundTheme(theme);
		expect(problems.some((p) => p.includes("duration must be >="))).toBe(true);
	});

	it("reports a layer longer than MAX_LAYER_MS", () => {
		const theme = cloneTheme();
		theme.cues.hover.layers[0]!.duration = SOUND_LIMITS.MAX_LAYER_MS + 50;
		theme.cues.hover.layers[0]!.envelope = { attack: 2, decay: 6, sustain: 0, release: 8 };
		const problems = validateSoundTheme(theme);
		expect(
			problems.some((p) => p.includes(`duration must be <= ${SOUND_LIMITS.MAX_LAYER_MS}ms`))
		).toBe(true);
	});

	it("reports a whole-cue span over 120ms for a non success/error cue", () => {
		const theme = cloneTheme();
		theme.cues.hover.layers[0]!.duration = 130;
		theme.cues.hover.layers[0]!.envelope = { attack: 2, decay: 6, sustain: 0, release: 8 };
		const problems = validateSoundTheme(theme);
		expect(problems.some((p) => p.includes("exceeds 120ms"))).toBe(true);
	});

	it("allows success/error cues up to 300ms but flags beyond that", () => {
		const theme = cloneTheme();
		const last = theme.cues.success.layers[theme.cues.success.layers.length - 1]!;
		last.delay = 250;
		expect(
			validateSoundTheme(theme).some((p) => p.includes("success") && p.includes("exceeds"))
		).toBe(true);
	});

	it("reports an invalid envelope curve", () => {
		const theme = cloneTheme();
		(theme.cues.hover.layers[0]!.envelope as { curve?: string }).curve = "cubic";
		expect(validateSoundTheme(theme).some((p) => p.includes("invalid envelope.curve"))).toBe(true);
	});

	it("reports a glide that is not positive or outlasts the layer", () => {
		for (const glide of [0, -1, Number.NaN, 10_000]) {
			const theme = cloneTheme();
			(theme.cues.hover.layers[0]! as { glide?: number }).glide = glide;
			expect(validateSoundTheme(theme).some((p) => p.includes("glide must be"))).toBe(true);
		}
	});

	it("reports an invalid wave", () => {
		const theme = cloneTheme();
		(theme.cues.hover.layers[0] as { wave: string }).wave = "not-a-wave";
		const problems = validateSoundTheme(theme);
		expect(problems.some((p) => p.includes("invalid wave"))).toBe(true);
	});

	it("reports an invalid filter type", () => {
		const theme = cloneTheme();
		theme.cues.error.layers[0]!.filter = { type: "not-a-filter" as never, frequency: 100 };
		const problems = validateSoundTheme(theme);
		expect(problems.some((p) => p.includes("invalid filter type"))).toBe(true);
	});

	it("reports a non-positive oscillator frequency", () => {
		const theme = cloneTheme();
		(theme.cues.hover.layers[0] as { frequency: number }).frequency = 0;
		const problems = validateSoundTheme(theme);
		expect(problems.some((p) => p.includes("frequency must be a finite number > 0"))).toBe(true);
	});

	it("reports a non-positive filter frequency", () => {
		const theme = cloneTheme();
		theme.cues.error.layers[0]!.filter = { type: "bandpass", frequency: 0 };
		const problems = validateSoundTheme(theme);
		expect(problems.some((p) => p.includes("filter frequency must be a finite number > 0"))).toBe(
			true
		);
	});

	// Infinity survives every `> 0` check but breaks the AudioParam assignment in
	// the engine, where the cue is dropped without a word. It has to fail here.
	it("reports a non-finite oscillator frequency, frequencyEnd and detune", () => {
		const theme = cloneTheme();
		const layer = theme.cues.hover.layers[0] as {
			frequency: number;
			frequencyEnd?: number;
			detune?: number;
		};
		layer.frequency = Number.POSITIVE_INFINITY;
		layer.frequencyEnd = Number.NaN;
		layer.detune = Number.POSITIVE_INFINITY;
		const problems = validateSoundTheme(theme);
		expect(problems.some((p) => p.includes("frequency must be a finite number > 0"))).toBe(true);
		expect(problems.some((p) => p.includes("frequencyEnd must be a finite number > 0"))).toBe(true);
		expect(problems.some((p) => p.includes("detune must be a finite number"))).toBe(true);
	});

	it("reports a non-finite filter frequency, frequencyEnd and q", () => {
		const theme = cloneTheme();
		theme.cues.error.layers[0]!.filter = {
			type: "bandpass",
			frequency: Number.POSITIVE_INFINITY,
			frequencyEnd: Number.POSITIVE_INFINITY,
			q: Number.NaN,
		};
		const problems = validateSoundTheme(theme);
		expect(problems.some((p) => p.includes("filter frequency must be a finite number > 0"))).toBe(
			true
		);
		expect(
			problems.some((p) => p.includes("filter frequencyEnd must be a finite number > 0"))
		).toBe(true);
		expect(problems.some((p) => p.includes("filter q must be a finite number"))).toBe(true);
	});

	it("returns [] for a minimal valid theme", () => {
		const minimal: SoundThemeDefinition = {
			name: "fancy",
			cues: Object.fromEntries(
				SOUND_CUES.map((cue) => [
					cue,
					{
						layers: [
							{
								kind: "oscillator" as const,
								wave: "sine" as const,
								frequency: 440,
								gain: 0.1,
								envelope: { attack: 2, decay: 6, sustain: 0, release: 8 },
								duration: 20,
							},
						],
					},
				])
			) as SoundThemeDefinition["cues"],
		};
		expect(validateSoundTheme(minimal)).toEqual([]);
	});
});

describe("ROUND_SOUND_THEME", () => {
	const layersOf = (cue: (typeof SOUND_CUES)[number]) => ROUND_SOUND_THEME.cues[cue].layers;

	it("defines every cue in SOUND_CUES", () => {
		expect(Object.keys(ROUND_SOUND_THEME.cues).sort()).toEqual([...SOUND_CUES].sort());
	});

	it("is valid per the validator", () => {
		expect(validateSoundTheme(ROUND_SOUND_THEME)).toEqual([]);
	});

	it("is registered as round, frozen, and returned by getSoundTheme", () => {
		expect(ROUND_SOUND_THEME.name).toBe("round");
		expect(SOUND_THEMES.round).toBe(ROUND_SOUND_THEME);
		expect(getSoundTheme("round")).toBe(ROUND_SOUND_THEME);
		expect(Object.isFrozen(ROUND_SOUND_THEME.cues.press.layers)).toBe(true);
	});

	it("is a different palette from fancy, which stays the default", () => {
		expect(ROUND_SOUND_THEME.cues).not.toEqual(FANCY_SOUND_THEME.cues);
		expect(DEFAULT_SOUND_PREFERENCES.theme).toBe("fancy");
	});

	// The look is part of the contract: soft edges, low-mid bodies, no bright layer.
	it("keeps oscillator bodies soft-edged, below 1 kHz, and sine or triangle", () => {
		for (const cue of SOUND_CUES) {
			for (const layer of layersOf(cue)) {
				if (layer.kind !== "oscillator") continue;
				expect(layer.envelope.attack, cue).toBeGreaterThanOrEqual(4);
				expect(["sine", "triangle"], cue).toContain(layer.wave);
				expect(Math.max(layer.frequency, layer.frequencyEnd ?? 0), cue).toBeLessThan(1000);
				if (layer.wave === "triangle") expect(layer.filter?.type, cue).toBe("lowpass");
			}
		}
	});

	it("gives every body a rebound and keeps noise low-passed and below the body", () => {
		for (const cue of SOUND_CUES) {
			const layers = layersOf(cue);
			const bodies = layers.filter((layer) => layer.kind === "oscillator");
			const loudestBody = Math.max(...bodies.map((layer) => layer.gain));
			for (const layer of layers) {
				if (layer.kind === "oscillator") {
					expect(layer.frequencyRebound, cue).toBeGreaterThan(0);
				} else {
					expect(layer.filter?.type, cue).toBe("lowpass");
					expect(layer.filter?.frequency ?? Infinity, cue).toBeLessThanOrEqual(1000);
					expect(layer.duration, cue).toBeLessThanOrEqual(30);
					expect(layer.gain, cue).toBeLessThan(loudestBody);
				}
			}
		}
	});
});

describe("validateSoundTheme — rebound", () => {
	function withPressLayer(patch: Record<string, unknown>): SoundThemeDefinition {
		const theme = cloneTheme();
		theme.cues.press.layers = [
			{
				kind: "oscillator",
				wave: "sine",
				frequency: 500,
				frequencyEnd: 300,
				glide: 10,
				gain: 0.5,
				envelope: { attack: 4, decay: 20, sustain: 0, release: 8 },
				duration: 32,
				...patch,
			} as SoundThemeDefinition["cues"]["press"]["layers"][number],
		];
		return theme;
	}

	it("accepts a rebound that fits after the glide", () => {
		expect(validateSoundTheme(withPressLayer({ frequencyRebound: 320, rebound: 22 }))).toEqual([]);
		expect(validateSoundTheme(withPressLayer({ frequencyRebound: 320 }))).toEqual([]);
	});

	it("reports a non-positive or non-finite frequencyRebound", () => {
		for (const frequencyRebound of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
			const problems = validateSoundTheme(withPressLayer({ frequencyRebound }));
			expect(problems.some((p) => p.includes("frequencyRebound must be"))).toBe(true);
		}
	});

	it("reports a frequencyRebound without frequencyEnd", () => {
		const problems = validateSoundTheme(
			withPressLayer({ frequencyEnd: undefined, glide: undefined, frequencyRebound: 320 })
		);
		expect(problems.some((p) => p.includes("frequencyRebound needs frequencyEnd"))).toBe(true);
	});

	it("reports a rebound that is not positive or does not fit after the glide", () => {
		for (const rebound of [0, -1, Number.NaN, 23]) {
			const problems = validateSoundTheme(withPressLayer({ frequencyRebound: 320, rebound }));
			expect(problems.some((p) => p.includes("rebound must be"))).toBe(true);
		}
	});
});
