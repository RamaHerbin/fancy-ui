import type { Reference } from "../types.js";

const entry: Reference = {
	id: "resizable-panels-nested",
	slug: "resizable-panels-nested",
	title: "Panels — nested resize",
	summary: "Drag the gaps between nested panels; where gaps meet, both directions resize at once.",
	creator: "Brian Vaughn",
	product: "react-resizable-panels",
	sourceUrl: "https://react-resizable-panels.vercel.app/examples/nested-groups",
	addedAt: "2026-10-03",
	verifiedAt: "2026-10-03",
	status: "published",
	interactionTags: ["drag"],
	styleTags: ["minimal"],
	approachTags: ["css"],
	tint: "#9fc3b4",
	sourceFramework: "react",
	implementationFrameworks: ["react"],
	codeAvailability: "open-source",
	analysis: {
		why: "Groups nest horizontally and vertically, and the gap between two panels is the handle: the cursor turns to a resize arrow on hover and the neighbours trade size as you drag. Near an intersection, one drag moves the column and the row together. The example prints the markup above the live layout, so structure and result sit side by side.",
		whenToUse:
			"Editors, dashboards and inspectors where the visitor decides how much room each pane gets.",
		watch:
			"Handles need a keyboard path (focus plus arrow keys) and a visible focus ring. Thin gaps are hard targets on touch; widen the hit area, not the visible line. Persist sizes so a reload does not undo the layout.",
		clues: [
			"sizes as percentages of the group",
			"pointer capture on the gap",
			"intersection hit test",
			"min and max per panel",
		],
	},
	curatedRank: 18,
	collections: ["tools"],
	components: [
		{
			slug: "sidebar",
			note: "Collapses a single side pane to a rail; it does not split the remaining space into resizable panels.",
		},
	],
	media: {
		src: "/lab/media/resizable-panels-nested.webp",
		width: 720,
		height: 450,
		alt: "Nested group markup above a live layout of five dark panels, the middle column widened by a drag.",
		credit: "Captured from the project's demo",
		license: "MIT",
		licenseUrl: "https://github.com/bvaughn/react-resizable-panels/blob/main/LICENSE.md",
		capturedAt: "2026-10-03",
	},
};

export default entry;
