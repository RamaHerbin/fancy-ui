import type { Reference } from "../types.js";

const entry: Reference = {
	id: "click-drag-interaction",
	slug: "click-drag-interaction",
	title: "Click Drag Interaction",
	summary: "A page-not-found drawing with its anchors and handles left showing.",
	creator: "ana howard",
	handle: "anahoward",
	sourceUrl: "https://x.com/AnaArsonist/status/2059627297896829050",
	addedAt: "2026-12-22",
	verifiedAt: "2026-12-22",
	status: "published",
	interactionTags: ["drag"],
	styleTags: ["line-art", "editorial"],
	approachTags: ["svg"],
	tint: "#4f8dff",
	codeAvailability: "unknown",
	analysis: {
		why: "The shape is presented the way a vector editor shows a selected path, so anyone who has drawn a curve knows what to try. The error page stops being a dead end: there is something to pull on.",
		whenToUse:
			"Pages with little to say, such as a 404 or an empty state, on a product made for people who design.",
		watch:
			"Keep the way home obvious and outside the toy. Handles need focus styles, arrow keys and targets larger than they look.",
		clues: [
			"store anchors and handles, rebuild the path on each move",
			"dragging an anchor carries its handles",
			"a smooth node mirrors the opposite handle",
			"spring back on release",
		],
	},
	curatedRank: 12,
	collections: ["tools"],
	components: [],
};

export default entry;
