/** The three cuts of glass. Angle in radians (0 = vertical ribs). */
export interface GlassPreset {
	label: string;
	angle: number;
	/** Sine bend of the flutes, as a fraction of the panel's short side. */
	wave: number;
	/** Added on top of the frost slider, so the wave pane reads as sandblasted. */
	frostBias: number;
}

export const PRESET_ORDER = ["reeded", "ribbed diagonal", "frosted wave"] as const;
export type PresetName = (typeof PRESET_ORDER)[number];

export const PRESETS: Record<PresetName, GlassPreset> = {
	reeded: { label: "Reeded", angle: 0, wave: 0, frostBias: 0 },
	"ribbed diagonal": { label: "Diagonal", angle: -0.62, wave: 0, frostBias: 0.04 },
	"frosted wave": { label: "Frosted wave", angle: 0.08, wave: 0.032, frostBias: 0.62 },
};

export function asPreset(value: unknown): PresetName {
	return (PRESET_ORDER as readonly string[]).includes(String(value))
		? (String(value) as PresetName)
		: "reeded";
}
