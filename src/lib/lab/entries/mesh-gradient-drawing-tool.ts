import type { Reference } from "../types.js";

const entry: Reference = {
	id: "mesh-gradient-drawing-tool",
	slug: "mesh-gradient-drawing-tool",
	title: "Mesh Gradient Drawing Tool",
	summary: "Draw with a mesh gradient instead of filling a box with one.",
	creator: "Isaiah",
	handle: "eyexayuh",
	sourceUrl: "https://x.com/eyexayuh/status/2107517313943564771",
	addedAt: "2026-12-22",
	verifiedAt: "2026-12-22",
	status: "published",
	interactionTags: ["drag"],
	styleTags: ["gradient", "playful"],
	approachTags: ["webgl"],
	tint: "#e07bff",
	codeAvailability: "unknown",
	analysis: {
		why: "Mesh gradients are usually set up with points and handles, then left alone. Treating them as something you draw with turns a setting into a gesture, and the result keeps the trace of the hand.",
		whenToUse:
			"Creative tools, cover makers and wallpaper pages, or a hero that invites one stroke.",
		watch:
			"Blending distant hues in sRGB goes grey in the middle. On touch, decide which strokes scroll and which paint.",
		clues: [
			"colour points blended by inverse distance",
			"blend in OKLab to keep the middle vivid",
			"push the field along the drag direction",
			"add a little grain against banding",
		],
	},
	curatedRank: 8,
	collections: ["tools"],
	components: [
		{ slug: "fluid-cursor", note: "Pointer strokes stir coloured fluid; nothing is kept." },
		{ slug: "mosaic-glow", note: "A field of coloured light used as a surface, without drawing." },
	],
};

export default entry;
