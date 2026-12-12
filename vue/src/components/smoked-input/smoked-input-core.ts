/**
 * Pure geometry for SmokedInput's clear droplet.
 *
 * No DOM, no framework, no glass engine: the wrapper hands the field's size
 * in and gets the droplet's box back, in field-local CSS px. Byte-identical in
 * the three framework trees.
 */

export interface SmokedInputBox {
	x: number;
	y: number;
	width: number;
	height: number;
}

/** Diameter of the droplet as a fraction of the field height (28 px in a 44 px field). */
export const SMOKED_INPUT_DROP_RATIO = 28 / 44;
/**
 * The seed the droplet buds from and melts back into: 2 px wide and a NEGATIVE
 * 24 px tall. A box with a negative height has no inside, so the engine draws
 * nothing for it (not even a dot), and its contact shadow on the field stays
 * under 2 %. Growing from it, the droplet appears the moment its height crosses
 * zero; shrinking, it flattens into the field and is gone.
 */
export const SMOKED_INPUT_DROP_SEED = { width: 2, height: -24 } as const;
/** Margin the engine keeps between a lens and the end of its body, CSS px. */
export const SMOKED_INPUT_EDGE = 4;
/** Droplet layout spring: a slight overshoot, a bead of liquid settling. */
export const SMOKED_INPUT_DROP_FREQUENCY = 3.8;
export const SMOKED_INPUT_DROP_DAMPING = 0.62;
/**
 * How long the melted droplet stays in the engine before it is removed, ms.
 * The 3.8 Hz spring is within a pixel of its seed by then.
 */
export const SMOKED_INPUT_MELT_MS = 360;

/**
 * The droplet box. Shown: a circle concentric with the trailing rounded end
 * of the field. Hidden: the (invisible) seed on the trailing edge, which the
 * layout spring grows from and shrinks back into. `rtl` puts the trailing edge on the left.
 */
export function smokedInputDropRect(
	field: { width: number; height: number },
	shown: boolean,
	rtl = false
): SmokedInputBox {
	const w = Math.max(field.width, 0);
	const h = Math.max(field.height, 0);
	const cy = h / 2;
	if (!shown) {
		const { width: sw, height: sh } = SMOKED_INPUT_DROP_SEED;
		const cx = rtl ? SMOKED_INPUT_EDGE + sw / 2 : w - SMOKED_INPUT_EDGE - sw / 2;
		return { x: cx - sw / 2, y: cy - sh / 2, width: sw, height: sh };
	}
	const d = Math.min(h * SMOKED_INPUT_DROP_RATIO, Math.max(w - 2 * SMOKED_INPUT_EDGE, 0));
	const cx = rtl ? h / 2 : w - h / 2;
	return { x: cx - d / 2, y: cy - d / 2, width: d, height: d };
}
