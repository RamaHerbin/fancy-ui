import type { Reference } from "../types.js";

const entry: Reference = {
	id: "fluted-glass-effect-editor",
	slug: "fluted-glass-effect-editor",
	title: "Fluted Glass Effect Editor",
	summary: "Ribbed glass over a gradient, with the settings beside it.",
	creator: "Morflax",
	handle: "morflax_com",
	sourceUrl: "https://x.com/morflax_com/status/2097669729859043410",
	addedAt: "2026-12-22",
	verifiedAt: "2026-12-22",
	status: "published",
	interactionTags: ["drag", "ambient"],
	styleTags: ["glass", "gradient"],
	approachTags: ["webgl"],
	tint: "#ff8a5c",
	codeAvailability: "unknown",
	analysis: {
		why: "Each rib repeats a narrow slice of what is behind it, so a simple blob becomes a rhythm. Having the controls next to the picture teaches the material: you see which number makes it glass and which one makes it plastic.",
		whenToUse: "Covers, headers and backdrops where the content is colour rather than information.",
		watch:
			"Fine ribs alias on low-density screens and can shimmer when they move. Do not put text behind them.",
		clues: [
			"offset the lookup by the slope of each rib",
			"split the offsets slightly per colour channel",
			"a bright line at every rib edge",
			"blur a little inside the rib for frost",
		],
	},
	curatedRank: 10,
	collections: ["light-and-material", "tools"],
	components: [
		{ slug: "frosted-glass", note: "Blurs what is behind it evenly, without ribs." },
		{ slug: "liquid-glass", note: "Bends the backdrop at the edges of a panel." },
		{ slug: "smoked-glass", note: "Tinted glass with a rendered rim, meant for interface panels." },
	],
};

export default entry;
