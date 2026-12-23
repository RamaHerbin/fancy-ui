import type { Reference } from "../types.js";

const entry: Reference = {
	id: "ticket-ui",
	slug: "ticket-ui",
	title: "Ticket UI",
	summary: "An event ticket lit like the screen of a heat camera.",
	creator: "Ankur",
	handle: "ankur5ahu",
	sourceUrl: "https://x.com/ankur5ahu/status/2082743094550913309",
	addedAt: "2026-12-22",
	verifiedAt: "2026-12-22",
	status: "published",
	interactionTags: ["hover"],
	styleTags: ["thermal", "tactile"],
	approachTags: ["webgl"],
	tint: "#ff9b3d",
	codeAvailability: "unknown",
	analysis: {
		why: "A heat palette implies that something warm was here. On a dark ticket it turns a static pass into a surface with a memory, and the printed information stays the coolest, calmest part.",
		whenToUse:
			"Passes, tickets and invitations: a small document that people open more than once and like to show.",
		watch:
			"Date, seat and code must stay readable over every colour of the ramp. A scannable code belongs outside the effect.",
		clues: [
			"one heat value per pixel, cooled every frame",
			"map heat through a five-stop colour ramp",
			"deposit along the pointer's path",
			"cut the ticket shape with a mask",
		],
	},
	curatedRank: 11,
	collections: ["light-and-material"],
	components: [
		{
			slug: "card-spotlight",
			note: "Light follows the pointer on a card, without a trail or a palette.",
		},
	],
};

export default entry;
