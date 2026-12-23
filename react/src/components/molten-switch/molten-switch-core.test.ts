import { describe, expect, it } from "vitest";
import {
	MOLTEN_SWITCH_DRAG_THRESHOLD,
	MOLTEN_SWITCH_SIZES,
	MOLTEN_SWITCH_THUMB,
	buildSwitchScene,
	normaliseSwitchHue,
	normaliseSwitchSize,
	normaliseSwitchTheme,
	parseCssRgb,
	relativeLuminance,
	resolveSwitchHue,
	resolveSwitchTheme,
	switchCheckedAt,
	switchDragFraction,
	switchIsDrag,
	switchKeyToggles,
	switchMetrics,
	switchThumbFraction,
	switchThumbSize,
	switchThumbX,
	switchTravel,
	themeFromBackground,
} from "./molten-switch-core";

const md = MOLTEN_SWITCH_SIZES.md;

describe("molten switch props", () => {
	it("falls back to md and auto for unknown values", () => {
		expect(normaliseSwitchSize("xl")).toBe("md");
		expect(normaliseSwitchSize("lg")).toBe("lg");
		expect(switchMetrics(undefined)).toBe(md);
		expect(normaliseSwitchTheme("sepia")).toBe("auto");
		expect(normaliseSwitchTheme("light")).toBe("light");
	});

	it("wraps hues to [0, 360) and drops non-numbers", () => {
		expect(normaliseSwitchHue(-30)).toBe(330);
		expect(normaliseSwitchHue(725)).toBe(5);
		expect(normaliseSwitchHue(Number.NaN)).toBeNull();
		expect(normaliseSwitchHue("120")).toBeNull();
		expect(normaliseSwitchHue(undefined)).toBeNull();
	});

	it("uses hueChecked only while on", () => {
		expect(resolveSwitchHue(200, 40, false)).toBe(200);
		expect(resolveSwitchHue(200, 40, true)).toBe(40);
		expect(resolveSwitchHue(200, undefined, true)).toBe(200);
		expect(resolveSwitchHue(undefined, undefined, true)).toBeNull();
	});
});

describe("molten switch geometry", () => {
	it("keeps the thumb concentric with each end", () => {
		for (const m of Object.values(MOLTEN_SWITCH_SIZES)) {
			expect(switchTravel(m)).toBe(m.width - m.height);
			expect(switchThumbX(0, m)).toBe(m.height / 2);
			expect(switchThumbX(1, m)).toBe(m.width - m.height / 2);
			expect(switchThumbSize(m)).toBeCloseTo(m.height * MOLTEN_SWITCH_THUMB);
		}
	});

	it("clamps the thumb position", () => {
		expect(switchThumbX(-1, md)).toBe(md.height / 2);
		expect(switchThumbX(9, md)).toBe(md.width - md.height / 2);
		expect(switchThumbX(Number.NaN, md)).toBe(md.height / 2);
	});

	it("maps the state to a physical end, mirrored in right-to-left", () => {
		expect(switchThumbFraction(false)).toBe(0);
		expect(switchThumbFraction(true)).toBe(1);
		expect(switchThumbFraction(false, true)).toBe(1);
		expect(switchThumbFraction(true, true)).toBe(0);
	});

	it("lands a released thumb on the nearer end", () => {
		expect(switchCheckedAt(0.8)).toBe(true);
		expect(switchCheckedAt(0.2)).toBe(false);
		expect(switchCheckedAt(0.8, true)).toBe(false);
		expect(switchCheckedAt(0.2, true)).toBe(true);
		expect(switchCheckedAt(0.5, false, true)).toBe(true);
		expect(switchCheckedAt(Number.NaN, false, true)).toBe(true);
	});
});

describe("molten switch drag", () => {
	it("follows the pointer along the travel and clamps at the ends", () => {
		const travel = switchTravel(md);
		expect(switchDragFraction(0, travel / 2, md)).toBeCloseTo(0.5);
		expect(switchDragFraction(1, -travel / 4, md)).toBeCloseTo(0.75);
		expect(switchDragFraction(0, -50, md)).toBe(0);
		expect(switchDragFraction(1, 500, md)).toBe(1);
		expect(switchDragFraction(0.4, Number.NaN, md)).toBe(0.4);
		expect(switchDragFraction(0.4, 10, { width: 30, height: 30 })).toBe(0.4);
	});

	it("needs a few px of travel before a press is a drag", () => {
		expect(switchIsDrag(MOLTEN_SWITCH_DRAG_THRESHOLD - 1)).toBe(false);
		expect(switchIsDrag(-MOLTEN_SWITCH_DRAG_THRESHOLD)).toBe(true);
		expect(switchIsDrag(Number.POSITIVE_INFINITY)).toBe(false);
	});
});

describe("molten switch keys", () => {
	it("toggles on Space and Enter, never on a repeat", () => {
		expect(switchKeyToggles(" ")).toBe(true);
		expect(switchKeyToggles("Enter")).toBe(true);
		expect(switchKeyToggles("Spacebar")).toBe(true);
		expect(switchKeyToggles(" ", true)).toBe(false);
		expect(switchKeyToggles("ArrowRight")).toBe(false);
		expect(switchKeyToggles("Tab")).toBe(false);
	});
});

describe("molten switch theme", () => {
	it("parses computed rgb colours in both syntaxes", () => {
		expect(parseCssRgb("rgb(10, 20, 30)")).toEqual([10, 20, 30, 1]);
		expect(parseCssRgb("rgba(10, 20, 30, 0.5)")).toEqual([10, 20, 30, 0.5]);
		expect(parseCssRgb("rgb(10 20 30 / 25%)")).toEqual([10, 20, 30, 0.25]);
		expect(parseCssRgb("rgb(100% 0% 0%)")).toEqual([255, 0, 0, 1]);
		expect(parseCssRgb("transparent")).toBeNull();
		expect(parseCssRgb("rgb(a, b, c)")).toBeNull();
		expect(parseCssRgb("rgb(1, 2)")).toBeNull();
	});

	it("measures WCAG luminance", () => {
		expect(relativeLuminance(0, 0, 0)).toBe(0);
		expect(relativeLuminance(255, 255, 255)).toBeCloseTo(1);
	});

	it("reads a theme from an opaque background only", () => {
		expect(themeFromBackground("rgb(250, 249, 247)")).toBe("light");
		expect(themeFromBackground("rgb(18, 16, 30)")).toBe("dark");
		expect(themeFromBackground("rgba(255, 255, 255, 0.2)")).toBeNull();
		expect(themeFromBackground("rgba(0, 0, 0, 0)")).toBeNull();
	});

	it("lets a fixed theme win over detection, dark when nothing is known", () => {
		expect(resolveSwitchTheme("light", "dark")).toBe("light");
		expect(resolveSwitchTheme("auto", "light")).toBe("light");
		expect(resolveSwitchTheme("auto", null)).toBe("dark");
		expect(resolveSwitchTheme(undefined, null)).toBe("dark");
	});
});

describe("molten switch scene", () => {
	it("builds a switch scene with defaults", () => {
		expect(buildSwitchScene({ checked: false, theme: "dark" })).toEqual({
			kind: "switch",
			thumb: 0,
			droplets: true,
			hue: null,
			reflection: false,
			theme: "dark",
			reducedMotion: false,
		});
	});

	it("carries the state, the hues and the options", () => {
		expect(
			buildSwitchScene({
				checked: true,
				rtl: true,
				hue: 200,
				hueChecked: 400,
				droplets: false,
				reflection: true,
				theme: "light",
				reducedMotion: true,
			})
		).toEqual({
			kind: "switch",
			thumb: 0,
			droplets: false,
			hue: 40,
			reflection: true,
			theme: "light",
			reducedMotion: true,
		});
	});
});
