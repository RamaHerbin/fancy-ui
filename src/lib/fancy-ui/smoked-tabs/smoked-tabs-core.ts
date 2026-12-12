/**
 * Pure maths and keyboard logic for SmokedTabs.
 *
 * No DOM, no framework, no glass engine: the wrapper measures the options and
 * hands plain boxes in, and gets a lens rect and option indices back. Byte-
 * identical in the three framework trees.
 */

export interface SmokedTabsBox {
	x: number;
	y: number;
	width: number;
	height: number;
}

export interface SmokedTabsOption {
	value: string;
	label: string;
	disabled?: boolean;
	/** `id` given to the tab, so a panel can point back with `aria-labelledby`. */
	id?: string;
	/** `id` of the panel this tab shows, written to `aria-controls`. */
	controls?: string;
}

/** Margin kept between the lens and the end of the track, CSS px. */
export const SMOKED_TABS_LENS_INSET = 4;
/** Lens layout spring: a slight overshoot, settling in about a third of a second. */
export const SMOKED_TABS_LENS_FREQUENCY = 3.6;
export const SMOKED_TABS_LENS_DAMPING = 0.68;

/**
 * The lens box for the selected option, in track-local CSS px: the option's
 * own box, clamped so it never leaves the track minus `inset` on any side.
 * A track too small for the inset collapses the lens to the track's centre.
 */
export function smokedTabsLensRect(
	option: SmokedTabsBox,
	track: { width: number; height: number },
	inset = SMOKED_TABS_LENS_INSET
): SmokedTabsBox {
	const clampAxis = (start: number, size: number, limit: number): [number, number] => {
		const lo = inset;
		const hi = limit - inset;
		if (!(hi > lo)) return [limit / 2, 0];
		const a = Math.min(Math.max(start, lo), hi);
		const b = Math.min(Math.max(start + Math.max(size, 0), lo), hi);
		return [a, b - a];
	};
	const [x, width] = clampAxis(option.x, option.width, track.width);
	const [y, height] = clampAxis(option.y, option.height, track.height);
	return { x, y, width, height };
}

/** Index of the option holding `value`, or -1. */
export function smokedTabsIndexOf(options: readonly SmokedTabsOption[], value: unknown): number {
	return options.findIndex((o) => o.value === value);
}

/**
 * The option that holds the single tab stop: the selected one when it is
 * enabled, otherwise the first enabled option, otherwise -1.
 */
export function smokedTabsTabStop(options: readonly SmokedTabsOption[], value: unknown): number {
	const i = smokedTabsIndexOf(options, value);
	if (i >= 0 && !options[i]!.disabled) return i;
	return options.findIndex((o) => !o.disabled);
}

export type SmokedTabsKey = "ArrowLeft" | "ArrowRight" | "Home" | "End";

/**
 * Where a key moves focus from option `from`. Arrows wrap and skip disabled
 * options; in a right-to-left track ArrowLeft moves forward. Returns -1 for a
 * key the tablist does not handle or when no option is enabled.
 */
export function smokedTabsMove(
	options: readonly SmokedTabsOption[],
	from: number,
	key: string,
	rtl = false
): number {
	const n = options.length;
	const enabled = (i: number) => !options[i]?.disabled;
	if (!options.some((_, i) => enabled(i))) return -1;
	if (key === "Home") return options.findIndex((_, i) => enabled(i));
	if (key === "End") {
		for (let i = n - 1; i >= 0; i--) if (enabled(i)) return i;
		return -1;
	}
	let step: number;
	if (key === "ArrowRight") step = rtl ? -1 : 1;
	else if (key === "ArrowLeft") step = rtl ? 1 : -1;
	else return -1;
	let i = from >= 0 && from < n ? from : step > 0 ? -1 : n;
	for (let k = 0; k < n; k++) {
		i = (i + step + n) % n;
		if (enabled(i)) return i;
	}
	return -1;
}
