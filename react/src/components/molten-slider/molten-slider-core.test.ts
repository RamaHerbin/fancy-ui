import { describe, expect, it } from "vitest";
import { MOLTEN_HUE_DARK, MOLTEN_HUE_LIGHT } from "../../internals/molten/molten-engine";
import { MOLTEN_LOOK } from "../../internals/molten/molten-shader";
import {
	MOLTEN_SLIDER_BAR,
	MOLTEN_SLIDER_HUE_DARK,
	MOLTEN_SLIDER_HUE_LIGHT,
	moltenSliderFraction,
	moltenSliderFractionAt,
	moltenSliderGrabOffset,
	moltenSliderHue,
	moltenSliderHueAngle,
	moltenSliderKey,
	moltenSliderPageStep,
	moltenSliderRange,
	moltenSliderRootDark,
	moltenSliderRtl,
	moltenSliderScene,
	moltenSliderSnap,
	moltenSliderTheme,
	moltenSliderThumbCentre,
	moltenSliderThumbFraction,
	moltenSliderTint,
	moltenSliderValueAt,
	moltenSliderValueText,
} from "./molten-slider-core";

const r100 = moltenSliderRange("value", 0, 100, 1);

describe("molten-slider-core", () => {
	it("mirrors the engine's defaults and the shader's bar", () => {
		expect(MOLTEN_SLIDER_HUE_DARK).toBe(MOLTEN_HUE_DARK);
		expect(MOLTEN_SLIDER_HUE_LIGHT).toBe(MOLTEN_HUE_LIGHT);
		expect(MOLTEN_SLIDER_BAR).toBe(MOLTEN_LOOK.SL_R);
	});

	it("normalises the range; hue mode is fixed to 0..360", () => {
		expect(moltenSliderRange("value", 10, 5, 0)).toEqual({ min: 10, max: 10, step: 1 });
		expect(moltenSliderRange("value", NaN, undefined, -2)).toEqual({ min: 0, max: 100, step: 1 });
		expect(moltenSliderRange("hue", 10, 20, 5)).toEqual({ min: 0, max: 360, step: 5 });
		expect(moltenSliderRange("hue", 10, 20, undefined).step).toBe(1);
	});

	it("snaps to the step grid like a native range", () => {
		expect(moltenSliderSnap(42.4, r100)).toBe(42);
		expect(moltenSliderSnap(42.5, r100)).toBe(43);
		expect(moltenSliderSnap(-5, r100)).toBe(0);
		expect(moltenSliderSnap(500, r100)).toBe(100);
		expect(moltenSliderSnap(NaN, r100)).toBe(0);
		const tenths = moltenSliderRange("value", 0, 1, 0.1);
		expect(moltenSliderSnap(0.30000000000000004, tenths)).toBe(0.3);
		// The last step that fits under max.
		expect(moltenSliderSnap(10, moltenSliderRange("value", 0, 10, 3))).toBe(9);
	});

	it("maps value and fraction both ways", () => {
		expect(moltenSliderFraction(25, r100)).toBe(0.25);
		expect(moltenSliderFraction(5, moltenSliderRange("value", 5, 5, 1))).toBe(0);
		expect(moltenSliderValueAt(0.337, r100)).toBe(34);
		expect(moltenSliderValueAt(2, r100)).toBe(100);
	});

	it("flips the thumb in a right-to-left value slider, never in hue mode", () => {
		expect(moltenSliderRtl("value", "rtl")).toBe(true);
		expect(moltenSliderRtl("hue", "rtl")).toBe(false);
		expect(moltenSliderRtl("value", "ltr")).toBe(false);
		expect(moltenSliderThumbFraction(0.25, false)).toBe(0.25);
		expect(moltenSliderThumbFraction(0.25, true)).toBe(0.75);
		expect(moltenSliderThumbFraction(NaN, false)).toBe(0);
	});

	it("reads a pointer x as a fraction, the thumb's half width trimmed off each end", () => {
		// 300 px wide at left 100, thumb 36: room 264.
		expect(moltenSliderFractionAt(118, 100, 300, 36, false)).toBe(0);
		expect(moltenSliderFractionAt(100 + 18 + 132, 100, 300, 36, false)).toBe(0.5);
		expect(moltenSliderFractionAt(500, 100, 300, 36, false)).toBe(1);
		expect(moltenSliderFractionAt(100 + 18 + 66, 100, 300, 36, true)).toBe(0.75);
		expect(moltenSliderFractionAt(150, 100, 20, 36, false)).toBe(0);
		expect(moltenSliderThumbCentre(0.5, 100, 300, 36)).toBe(250);
	});

	it("keeps the grab offset only when the press lands on the thumb", () => {
		expect(moltenSliderGrabOffset(110, 100, 36)).toBe(10);
		expect(moltenSliderGrabOffset(130, 100, 36)).toBe(0);
	});

	it("moves by keys: arrows by a step, pages by a tenth, Home and End to the ends", () => {
		expect(moltenSliderKey("ArrowRight", 50, r100, false)).toBe(51);
		expect(moltenSliderKey("ArrowLeft", 50, r100, false)).toBe(49);
		expect(moltenSliderKey("ArrowUp", 50, r100, false)).toBe(51);
		expect(moltenSliderKey("ArrowDown", 50, r100, false)).toBe(49);
		expect(moltenSliderKey("PageUp", 50, r100, false)).toBe(60);
		expect(moltenSliderKey("PageDown", 5, r100, false)).toBe(0);
		expect(moltenSliderKey("Home", 50, r100, false)).toBe(0);
		expect(moltenSliderKey("End", 50, r100, false)).toBe(100);
		expect(moltenSliderKey("ArrowRight", 100, r100, false)).toBe(100);
		expect(moltenSliderKey("Enter", 50, r100, false)).toBeNull();
	});

	it("flips left and right in a right-to-left slider, not up and down", () => {
		expect(moltenSliderKey("ArrowRight", 50, r100, true)).toBe(49);
		expect(moltenSliderKey("ArrowLeft", 50, r100, true)).toBe(51);
		expect(moltenSliderKey("ArrowUp", 50, r100, true)).toBe(51);
	});

	it("never pages by less than one step", () => {
		expect(moltenSliderPageStep(moltenSliderRange("value", 0, 10, 5))).toBe(5);
		expect(moltenSliderPageStep(moltenSliderRange("hue", 0, 0, 1))).toBe(36);
	});

	it("wraps hues and reads the angle off the bar", () => {
		expect(moltenSliderHue(-30)).toBe(330);
		expect(moltenSliderHue(720)).toBe(0);
		expect(moltenSliderHue(undefined)).toBeNull();
		expect(moltenSliderHue(NaN)).toBeNull();
		expect(moltenSliderHueAngle(0.25)).toBe(90);
		expect(moltenSliderHueAngle(1)).toBe(360);
	});

	it("tints with the angle in hue mode, the hue prop, or the theme's default", () => {
		expect(moltenSliderTint("hue", 75, 200, "dark")).toBe(75);
		expect(moltenSliderTint("value", 75, 200, "dark")).toBe(200);
		expect(moltenSliderTint("value", 75, undefined, "dark")).toBe(324);
		expect(moltenSliderTint("value", 75, undefined, "light")).toBe(56);
	});

	it("resolves the theme: explicit, then the root's claim, then the system", () => {
		expect(moltenSliderTheme("light", true, true)).toBe("light");
		expect(moltenSliderTheme("auto", true, false)).toBe("dark");
		expect(moltenSliderTheme("auto", false, true)).toBe("light");
		expect(moltenSliderTheme("auto", null, true)).toBe("dark");
		expect(moltenSliderTheme(undefined, null, false)).toBe("light");
		expect(moltenSliderRootDark("app dark", null)).toBe(true);
		expect(moltenSliderRootDark("light", null)).toBe(false);
		expect(moltenSliderRootDark("darkish", null)).toBeNull();
		expect(moltenSliderRootDark("dark", "light")).toBe(false);
	});

	it("gives a value text: the formatter, degrees in hue mode, else nothing", () => {
		expect(moltenSliderValueText(40, "value", (v) => `${v} %`)).toBe("40 %");
		expect(moltenSliderValueText(74.6, "hue")).toBe("75 degrees");
		expect(moltenSliderValueText(40, "value")).toBeUndefined();
	});

	it("builds the engine scene", () => {
		const base = {
			fraction: 0.25,
			held: false,
			mode: "value" as const,
			value: 25,
			theme: "dark" as const,
			reflection: false,
			reducedMotion: false,
			rtl: false,
		};
		expect(moltenSliderScene(base)).toEqual({
			kind: "slider",
			thumb: 0.25,
			drag: 0,
			huePaint: false,
			hue: null,
			theme: "dark",
			reflection: false,
			reducedMotion: false,
		});
		expect(moltenSliderScene({ ...base, held: true, rtl: true, hue: 400 })).toMatchObject({
			thumb: 0.75,
			drag: 1,
			hue: 40,
		});
		expect(
			moltenSliderScene({ ...base, mode: "hue", value: 90, rtl: true, hue: 10 })
		).toMatchObject({ thumb: 0.25, huePaint: true, hue: 90 });
	});
});
