import { describe, expect, it } from "vitest";
import {
	MOLTEN_BUTTON_HUE,
	MOLTEN_BUTTON_THEME_HUE,
	buttonScene,
	isPressKey,
	labelInk,
	contrastRatio,
	hslLuminance,
	MOLTEN_BUTTON_DARK_INK_BODY,
	MOLTEN_BUTTON_DARK_INK_RGB,
	MOLTEN_BUTTON_LIGHT_INK_BODY,
	normaliseButtonHue,
	normaliseSize,
	paintedHue,
	resolveTheme,
	type MoltenButtonState,
} from "./molten-button-core";

const idle: MoltenButtonState = {
	hovered: false,
	focusVisible: false,
	pressed: false,
	inert: false,
	ribbons: true,
	hue: MOLTEN_BUTTON_HUE,
	theme: "dark",
	reflection: false,
	reducedMotion: false,
};

describe("molten button props", () => {
	it("falls back to md for an unknown size", () => {
		expect(normaliseSize("sm")).toBe("sm");
		expect(normaliseSize("lg")).toBe("lg");
		expect(normaliseSize("xl")).toBe("md");
		expect(normaliseSize(undefined)).toBe("md");
	});

	it("wraps hues into [0, 360), keeps null and repairs junk", () => {
		expect(normaliseButtonHue(370)).toBe(10);
		expect(normaliseButtonHue(-30)).toBe(330);
		expect(normaliseButtonHue(720)).toBe(0);
		expect(normaliseButtonHue(null)).toBeNull();
		expect(normaliseButtonHue(Number.NaN)).toBe(MOLTEN_BUTTON_HUE);
		expect(normaliseButtonHue("red")).toBe(MOLTEN_BUTTON_HUE);
	});

	it("paints the theme hue when the hue is null", () => {
		expect(paintedHue(null, "dark")).toBe(MOLTEN_BUTTON_THEME_HUE.dark);
		expect(paintedHue(null, "light")).toBe(MOLTEN_BUTTON_THEME_HUE.light);
		expect(paintedHue(200, "light")).toBe(200);
	});

	it("puts dark ink on bright hues and light ink on deep ones", () => {
		expect(labelInk(MOLTEN_BUTTON_HUE)).toBe("light");
		expect(labelInk(MOLTEN_BUTTON_THEME_HUE.light)).toBe("dark");
		expect(labelInk(120)).toBe("dark");
		expect(labelInk(240)).toBe("light");
		expect(labelInk(0)).toBe("light");
	});

	it("keeps the label at 4.5:1 or better on every hue", () => {
		const [ls, ll] = MOLTEN_BUTTON_LIGHT_INK_BODY;
		const [ds, dl] = MOLTEN_BUTTON_DARK_INK_BODY;
		const [r, g, b] = MOLTEN_BUTTON_DARK_INK_RGB;
		const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
		const darkInk = 0.2126 * lin(r / 255) + 0.7152 * lin(g / 255) + 0.0722 * lin(b / 255);
		for (let hue = 0; hue < 360; hue += 1) {
			const ratio =
				labelInk(hue) === "light"
					? contrastRatio(1, hslLuminance(hue, ls, ll))
					: contrastRatio(darkInk, hslLuminance(hue, ds, dl));
			expect(ratio, `hue ${hue}`).toBeGreaterThanOrEqual(4.5);
		}
		// The two edges a fixed band used to get wrong.
		expect(labelInk(30)).toBe("dark");
		expect(labelInk(200)).toBe("dark");
	});
});

describe("molten button theme", () => {
	it("keeps an explicit theme", () => {
		expect(resolveTheme("light", { colorScheme: "dark", rootDark: true })).toBe("light");
		expect(resolveTheme("dark", {})).toBe("dark");
	});

	it("reads auto from the colour scheme, then the root class, then the system", () => {
		expect(resolveTheme("auto", { colorScheme: "dark" })).toBe("dark");
		expect(resolveTheme("auto", { colorScheme: "light", prefersDark: true })).toBe("light");
		expect(resolveTheme("auto", { colorScheme: "light dark", rootDark: true })).toBe("dark");
		expect(resolveTheme("auto", { colorScheme: "normal", prefersDark: true })).toBe("dark");
		expect(resolveTheme("auto", {})).toBe("light");
		expect(resolveTheme(undefined)).toBe("light");
	});
});

describe("molten button scene", () => {
	it("is a calm capsule at rest", () => {
		expect(buttonScene(idle)).toEqual({
			kind: "button",
			ribbons: 0,
			press: 0,
			hue: MOLTEN_BUTTON_HUE,
			theme: "dark",
			reflection: false,
			reducedMotion: false,
		});
	});

	it("raises ribbons on hover or keyboard focus and squashes on press", () => {
		expect(buttonScene({ ...idle, hovered: true }).ribbons).toBe(1);
		expect(buttonScene({ ...idle, focusVisible: true }).ribbons).toBe(1);
		expect(buttonScene({ ...idle, pressed: true }).press).toBe(1);
	});

	it("keeps ribbons down when turned off or under reduced motion, press still lands", () => {
		expect(buttonScene({ ...idle, hovered: true, ribbons: false }).ribbons).toBe(0);
		const reduced = buttonScene({ ...idle, hovered: true, pressed: true, reducedMotion: true });
		expect(reduced.ribbons).toBe(0);
		expect(reduced.press).toBe(1);
		expect(reduced.reducedMotion).toBe(true);
	});

	it("settles when inert", () => {
		const s = buttonScene({
			...idle,
			hovered: true,
			focusVisible: true,
			pressed: true,
			inert: true,
		});
		expect(s.ribbons).toBe(0);
		expect(s.press).toBe(0);
	});

	it("carries hue, theme and reflection through", () => {
		const s = buttonScene({ ...idle, hue: null, theme: "light", reflection: true });
		expect(s).toMatchObject({ hue: null, theme: "light", reflection: true });
	});
});

describe("molten button keys", () => {
	it("presses a button on Space and Enter, a link only on Enter", () => {
		expect(isPressKey(" ")).toBe(true);
		expect(isPressKey("Enter")).toBe(true);
		expect(isPressKey("Spacebar")).toBe(true);
		expect(isPressKey("a")).toBe(false);
		expect(isPressKey(" ", true)).toBe(false);
		expect(isPressKey("Enter", true)).toBe(true);
	});

	it("ignores auto-repeat", () => {
		expect(isPressKey("Enter", false, true)).toBe(false);
	});
});
