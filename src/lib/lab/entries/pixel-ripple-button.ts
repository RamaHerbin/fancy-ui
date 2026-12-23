import type { Reference } from "../types.js";

const entry: Reference = {
	id: "pixel-ripple-button",
	slug: "pixel-ripple-button",
	title: "Pixel Ripple Button",
	summary: "A button whose surface ripples in square pixels.",
	creator: "Raul",
	handle: "raul_dronca",
	sourceUrl: "https://x.com/raul_dronca/status/2093270659824529461",
	addedAt: "2026-12-22",
	verifiedAt: "2026-12-22",
	status: "published",
	interactionTags: ["hover", "press"],
	styleTags: ["pixel", "playful"],
	approachTags: ["canvas"],
	tint: "#5b82ff",
	codeAvailability: "unknown",
	analysis: {
		why: "A ripple is usually a smooth circle. Cut into a coarse grid, the same wave becomes a texture you can count, and the button feels made of parts. Watch the front of the wave: the steps between tones do the work, not the speed.",
		whenToUse:
			"A single primary action on a page with a pixel or retro accent. One is a signature, five are static.",
		watch:
			"Keep the label above the grid at full contrast, and draw the focus ring outside the effect.",
		clues: [
			"one brightness value per cell",
			"ring = distance from the pointer minus time",
			"quantise to three or four tones",
			"ordered dither between them",
		],
	},
	curatedRank: 6,
	collections: ["controls"],
	components: [
		{
			slug: "ripple-button",
			note: "A smooth light ripple from the point you press, without a grid.",
		},
		{ slug: "pixel-loader", note: "The pixel grid as a loading indicator." },
		{ slug: "flickering-grid", note: "A grid of flickering squares used as a background." },
	],
};

export default entry;
