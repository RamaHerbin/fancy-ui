import type { Reference } from "../types.js";

const entry: Reference = {
	id: "komorebi-koi-pond",
	slug: "komorebi-koi-pond",
	title: "Komorebi Zen Koi Pond",
	summary: "A pond seen from above, with koi, blossoms and water that answers you.",
	creator: "siddharth",
	handle: "buildwithsid",
	sourceUrl: "https://x.com/buildwithsid/status/2106763583250108511",
	addedAt: "2026-12-22",
	verifiedAt: "2026-12-22",
	status: "published",
	interactionTags: ["press", "ambient"],
	styleTags: ["nature", "playful"],
	approachTags: ["webgl"],
	tint: "#ff9e8a",
	codeAvailability: "unknown",
	analysis: {
		why: "Everything shares one surface. A disturbance in the water bends what lies under it, and the fish belong to the same place instead of being pasted on top. Watch how long the scene takes to calm down again: the patience is the effect.",
		whenToUse:
			"A hero, a waiting screen or an ambient page where the visitor has a minute and nothing to complete.",
		watch:
			"A full-screen simulation costs battery: stop it off screen and offer a still. Nothing essential should live inside the canvas.",
		clues: [
			"height field for the water, sampled as normals",
			"refract the floor with those normals",
			"simple flocking rules for the fish",
			"shadows on the floor give the depth",
		],
	},
	curatedRank: 2,
	collections: ["light-and-material"],
	components: [
		{
			slug: "bg-sea",
			note: "A procedural sea seen from its surface, as a background; no fish and no pond.",
		},
	],
};

export default entry;
