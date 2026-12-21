import type { ExperimentMeta } from "../../types.js";

export const meta: ExperimentMeta = {
	slug: "bezier-404-letters",
	name: "Bezier 404 Letters",
	styleFamily: "vector editor",
	technique: "SVG",
	summary:
		"A not-found page set in live outlines: drag anchors and handles to break the type, and it springs back.",
	background: "light",
	tint: "#4f7dff",
	credits: [
		{
			title: "Click Drag Interaction",
			author: "ana howard",
			url: "https://x.com/AnaArsonist/status/2059627297896829050",
		},
	],
	controls: [
		{ type: "color", key: "accent", label: "Handle colour", default: "#ff4d1a" },
		{
			type: "number",
			key: "stiffness",
			label: "Spring stiffness",
			min: 40,
			max: 600,
			step: 10,
			default: 220,
		},
		{
			type: "number",
			key: "bounce",
			label: "Overshoot",
			min: 0,
			max: 0.8,
			step: 0.05,
			default: 0.35,
		},
		{
			type: "number",
			key: "memory",
			label: "Plastic memory",
			min: 0,
			max: 0.9,
			step: 0.05,
			default: 0,
		},
		{ type: "boolean", key: "guides", label: "Construction guides", default: true },
		{ type: "boolean", key: "fill", label: "Start filled", default: false },
	],
};
