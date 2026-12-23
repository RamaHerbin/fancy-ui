/**
 * Pure logic for MoltenButton: prop normalisation, the scene the liquid-chrome
 * engine is sent, the label ink for a hue, theme resolution and the keys that
 * press the button.
 *
 * No DOM, no framework, no engine import: the scene is returned as plain data
 * whose shape matches the engine's scene spec. Byte-identical in the three
 * framework trees.
 */

export type MoltenButtonSize = "sm" | "md" | "lg";
export type MoltenButtonTheme = "dark" | "light";
export type MoltenButtonThemeInput = "auto" | MoltenButtonTheme;
export type MoltenButtonInk = "light" | "dark";

/** The house hue, degrees: a magenta leaning to violet. */
export const MOLTEN_BUTTON_HUE = 318;

export const MOLTEN_BUTTON_SIZES: readonly MoltenButtonSize[] = Object.freeze(["sm", "md", "lg"]);

/**
 * The label sits on the body's mid stop. Light ink is drawn over
 * hsl(h 92% 42%); dark ink over the brighter dark-ink body, hsl(h 95% 52%).
 * The ink is chosen by contrast, never by a fixed hue band.
 */
export const MOLTEN_BUTTON_LIGHT_INK_BODY = Object.freeze([92, 42] as const);
export const MOLTEN_BUTTON_DARK_INK_BODY = Object.freeze([95, 52] as const);
/** The dark label ink, sRGB 0-255; light ink is white. */
export const MOLTEN_BUTTON_DARK_INK_RGB = Object.freeze([0x2a, 0x16, 0x06] as const);

export function normaliseSize(size: unknown): MoltenButtonSize {
	return size === "sm" || size === "lg" ? size : "md";
}

/**
 * Degrees wrapped to [0, 360). `null` keeps "let the engine pick by theme";
 * anything else that is not a finite number falls back to the house hue.
 */
export function normaliseButtonHue(hue: unknown): number | null {
	if (hue === null) return null;
	if (typeof hue !== "number" || !Number.isFinite(hue)) return MOLTEN_BUTTON_HUE;
	return ((hue % 360) + 360) % 360;
}

/** The hue the engine paints when `hue` is null: these mirror its own theme defaults. */
export const MOLTEN_BUTTON_THEME_HUE: Readonly<Record<MoltenButtonTheme, number>> = Object.freeze({
	dark: 324,
	light: 56,
});

/** The hue actually painted, for the CSS fallback and the label ink. */
export function paintedHue(hue: number | null, theme: MoltenButtonTheme): number {
	return hue ?? MOLTEN_BUTTON_THEME_HUE[theme];
}

function channel(c: number): number {
	return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(r: number, g: number, b: number): number {
	return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** Relative luminance of hsl(h s% l%), CSS hsl() semantics. */
export function hslLuminance(h: number, s: number, l: number): number {
	const sat = s / 100;
	const lig = l / 100;
	const k = (n: number) => (n + h / 30) % 12;
	const a = sat * Math.min(lig, 1 - lig);
	const f = (n: number) => lig - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
	return luminance(f(0), f(8), f(4));
}

/** WCAG contrast ratio between two relative luminances. */
export function contrastRatio(a: number, b: number): number {
	const hi = Math.max(a, b);
	const lo = Math.min(a, b);
	return (hi + 0.05) / (lo + 0.05);
}

/**
 * Light or dark label ink over the liquid at `hue` (degrees, already
 * normalised): whichever pairing of ink and body stop has the higher contrast.
 */
export function labelInk(hue: number): MoltenButtonInk {
	const [ls, ll] = MOLTEN_BUTTON_LIGHT_INK_BODY;
	const [ds, dl] = MOLTEN_BUTTON_DARK_INK_BODY;
	const [r, g, b] = MOLTEN_BUTTON_DARK_INK_RGB;
	const light = contrastRatio(1, hslLuminance(hue, ls, ll));
	const dark = contrastRatio(luminance(r / 255, g / 255, b / 255), hslLuminance(hue, ds, dl));
	return dark > light ? "dark" : "light";
}

/**
 * Resolve the page theme. An explicit `"dark"` / `"light"` wins. For `"auto"`,
 * in order: a computed `color-scheme` that names only one scheme, a `dark`
 * class on the root element, then the system preference.
 */
export function resolveTheme(
	input: unknown,
	page: { colorScheme?: string | null; rootDark?: boolean; prefersDark?: boolean } = {}
): MoltenButtonTheme {
	if (input === "dark" || input === "light") return input;
	const scheme = page.colorScheme ?? "";
	const dark = /\bdark\b/.test(scheme);
	const light = /\blight\b/.test(scheme);
	if (dark && !light) return "dark";
	if (light && !dark) return "light";
	if (page.rootDark) return "dark";
	return page.prefersDark ? "dark" : "light";
}

/** What the button is doing, as the wrapper sees it. */
export interface MoltenButtonState {
	hovered: boolean;
	focusVisible: boolean;
	pressed: boolean;
	/** Disabled or loading: no ribbons, no press. */
	inert: boolean;
	/** The `ribbons` prop. */
	ribbons: boolean;
	hue: number | null;
	theme: MoltenButtonTheme;
	reflection: boolean;
	reducedMotion: boolean;
}

/** The scene for the engine; structurally the engine's scene spec. */
export interface MoltenButtonScene {
	kind: "button";
	ribbons: number;
	press: number;
	hue: number | null;
	theme: MoltenButtonTheme;
	reflection: boolean;
	reducedMotion: boolean;
}

export function buttonScene(state: MoltenButtonState): MoltenButtonScene {
	const live = !state.inert;
	const raised =
		live && state.ribbons && !state.reducedMotion && (state.hovered || state.focusVisible);
	return {
		kind: "button",
		ribbons: raised ? 1 : 0,
		press: live && state.pressed ? 1 : 0,
		hue: state.hue,
		theme: state.theme,
		reflection: state.reflection,
		reducedMotion: state.reducedMotion,
	};
}

/**
 * Whether `key` presses the button. A native button activates on Space and
 * Enter; a link only on Enter. Auto-repeat does not press again.
 */
export function isPressKey(key: string, link = false, repeat = false): boolean {
	if (repeat) return false;
	if (key === "Enter") return true;
	return !link && (key === " " || key === "Spacebar");
}
