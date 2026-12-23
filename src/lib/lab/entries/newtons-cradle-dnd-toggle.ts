import type { Reference } from "../types.js";

const entry: Reference = {
	id: "newtons-cradle-dnd-toggle",
	slug: "newtons-cradle-dnd-toggle",
	title: "Newton's Cradle DND Toggle",
	summary: "A do-not-disturb switch built like the steel-ball toy on a desk.",
	creator: "Chris Tate",
	handle: "ctatedev",
	sourceUrl: "https://x.com/ctatedev/status/2124758781280002536",
	addedAt: "2026-12-22",
	verifiedAt: "2026-12-22",
	status: "published",
	interactionTags: ["press"],
	styleTags: ["tactile", "playful"],
	approachTags: ["css", "dom"],
	tint: "#35c79b",
	codeAvailability: "unknown",
	analysis: {
		why: "A toggle normally moves one thing. Here the press travels: energy enters on one side and the change comes out on the other. The metaphor also fits its setting, because a cradle at rest already looks like quiet.",
		whenToUse:
			"A setting people flip by feel and for pleasure, such as focus mode or sound. Not a dense settings list.",
		watch:
			"The state must be readable once everything has stopped, and announced as a switch. Commit it early: nobody should wait for the physics.",
		clues: [
			"one pendulum per ball",
			"equal masses swap velocity on contact",
			"flip the state at the impact",
			"small damping, or it never settles",
		],
	},
	curatedRank: 7,
	collections: ["controls"],
	components: [
		{ slug: "switch", note: "The everyday control: one thumb, one move, no physics." },
		{ slug: "sun-switch", note: "A theme switch that also turns the change into a small scene." },
	],
};

export default entry;
