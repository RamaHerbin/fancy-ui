import type { Reference } from "../types.js";

const entry: Reference = {
	id: "ascii-jellyfish-drift",
	slug: "ascii-jellyfish-drift",
	title: "ASCII Jellyfish Drift",
	summary: "A jellyfish drifting through the dark, drawn only with characters.",
	creator: "Kailash",
	handle: "kail_designs",
	sourceUrl: "https://x.com/kail_designs/status/2126013891524378719",
	addedAt: "2026-12-22",
	verifiedAt: "2026-12-22",
	status: "published",
	interactionTags: ["ambient"],
	styleTags: ["pixel", "nature"],
	approachTags: ["canvas"],
	tint: "#2dd4bf",
	codeAvailability: "unknown",
	analysis: {
		why: "A rigid grid of glyphs carries something soft. The bell and its trailing threads are read from density alone, and the dark cells around them do half the drawing. Watch the edges: they shimmer because a character has to choose, it cannot blur.",
		whenToUse: "A quiet hero, an empty state or an intro for a product that likes its terminal.",
		watch:
			"Thousands of characters are noise to a screen reader: draw on a canvas and describe it once. Give it a still pose for reduced motion.",
		clues: [
			"brightness per cell → index in a glyph ramp",
			"draw glyphs from an atlas, not as text nodes",
			"glow from a blurred copy added on top",
		],
	},
	curatedRank: 3,
	collections: ["light-and-material"],
	components: [
		{ slug: "matrix-rain", note: "Falling columns of glyphs; it draws no figure." },
		{
			slug: "bg-falling-stars",
			note: "Another ambient backdrop, made of light trails instead of characters.",
		},
	],
};

export default entry;
