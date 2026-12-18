import { describe, expect, it } from "vitest";
import { ROUND_SOUND_THEME, validateSoundTheme } from "$lib/fancy-ui/sound/themes.js";
import { SOUND_CUES, type CueRecipe } from "$lib/fancy-ui/sound/types.js";
import {
	encodeWavBytes,
	fromEditable,
	recipeFromEditable,
	recipeLiteral,
	toEditable,
	withCue,
} from "./bench.js";

describe("sound bench helpers", () => {
	it("round-trips every round recipe through the editable view unchanged", () => {
		for (const cue of SOUND_CUES) {
			const recipe = ROUND_SOUND_THEME.cues[cue];
			expect(recipeFromEditable(recipe.layers.map(toEditable)), cue).toEqual(recipe);
		}
	});

	it("keeps an edited layer valid however far the knobs go", () => {
		const [first] = ROUND_SOUND_THEME.cues.press.layers;
		if (!first) throw new Error("press has no layer");
		const layer = {
			...toEditable(first),
			attack: 0,
			decay: 1000,
			glide: 500,
			rebound: 500,
			gain: 3,
		};
		const theme = withCue(ROUND_SOUND_THEME, "success", { layers: [fromEditable(layer)] });
		const problems = validateSoundTheme(theme).filter((p) => p.startsWith("success"));
		// Only the span limit can still trip: knobs bound times, not the cue's total.
		expect(problems.every((p) => p.includes("exceeds") || p.includes("<= 400ms"))).toBe(true);
		const built = fromEditable(layer);
		expect(built.gain).toBe(1);
		expect(built.envelope.attack).toBe(2);
	});

	it("prints a literal that evaluates back to the same recipe", () => {
		const recipe = ROUND_SOUND_THEME.cues["toggle-on"];
		const literal = recipeLiteral("toggle-on", recipe);
		expect(literal.startsWith('"toggle-on": {')).toBe(true);
		expect(literal).toContain("frequencyRebound:");
		const parsed = new Function(`return { ${literal} };`)() as Record<string, CueRecipe>;
		expect(parsed["toggle-on"]).toEqual(recipe);
		expect(recipeLiteral("press", ROUND_SOUND_THEME.cues.press).startsWith("press: {")).toBe(true);
	});

	it("encodes 16-bit mono PCM with a correct header", () => {
		const bytes = encodeWavBytes(new Float32Array([0, 0.5, -0.5, 2]), 48000);
		const view = new DataView(bytes);
		expect(bytes.byteLength).toBe(44 + 8);
		expect(view.getUint32(24, true)).toBe(48000);
		expect(view.getUint16(34, true)).toBe(16);
		expect(view.getInt16(44 + 2, true)).toBe(16384);
		expect(view.getInt16(44 + 6, true)).toBe(32767);
	});
});
