import type { Reference } from "../types.js";

const entry: Reference = {
	id: "holo-card-effect",
	slug: "holo-card-effect",
	title: "Holo Card Effect",
	summary: "A pastel card that catches the light like foil when it tilts.",
	creator: "Arlan",
	handle: "arlanmarat",
	sourceUrl: "https://x.com/arlanoska/status/2085761610862510242",
	addedAt: "2026-12-22",
	verifiedAt: "2026-12-22",
	status: "published",
	interactionTags: ["hover", "ambient"],
	styleTags: ["iridescent", "tactile"],
	approachTags: ["css"],
	tint: "#c9b8ff",
	codeAvailability: "unknown",
	analysis: {
		why: "The colour does not sit on the card, it depends on the angle. Watch the pale bands slide one way while the highlight goes the other: that small disagreement is what reads as foil rather than as a gradient.",
		whenToUse:
			"One object worth holding: a membership card, a pass, a reward, a receipt you want kept.",
		watch:
			"Tilt needs a still version for reduced motion and a source other than hover on touch screens. Pale foil also eats contrast, so keep the type on a calm area.",
		clues: [
			"pointer position → two angles, eased by a spring",
			"spectrum layer that slides against the tilt",
			"soft white hotspot on top",
			"fine grain under a blend mode",
		],
	},
	curatedRank: 1,
	collections: ["light-and-material"],
	components: [
		{
			slug: "card-3d",
			note: "Tilts its content in depth toward the pointer; it has no foil or spectrum.",
		},
		{
			slug: "glare-card",
			note: "Moves a glare and a rainbow sheen with the pointer, on a dark card.",
		},
	],
};

export default entry;
