import type { ExperimentMeta } from "../../types.js";

export const meta: ExperimentMeta = {
	slug: "pendulum-toggle",
	name: "Pendulum Toggle",
	styleFamily: "Skeuomorphic",
	technique: "CSS + rAF physics",
	summary:
		"Steel balls in a glass tube trade momentum like a desk cradle; the far ball's strike flips a quiet/ring switch and swings a cream gauge.",
	background: "own",
	tint: "#2a9d7a",
	credits: [
		{
			title: "Newton's Cradle DND Toggle",
			author: "Chris Tate",
			url: "https://x.com/ctatedev/status/2124758781280002536",
		},
	],
	controls: [
		{
			type: "number",
			key: "swing",
			label: "Release angle (°)",
			min: 14,
			max: 42,
			step: 1,
			default: 34,
		},
		{ type: "number", key: "pace", label: "Pace", min: 0.5, max: 1.6, step: 0.05, default: 1 },
		{ type: "number", key: "drag", label: "Air drag", min: 0, max: 1, step: 0.01, default: 0.22 },
		{
			type: "number",
			key: "restitution",
			label: "Ball bounce",
			min: 0.9,
			max: 1,
			step: 0.005,
			default: 0.985,
		},
		{ type: "number", key: "balls", label: "Balls", min: 3, max: 7, step: 1, default: 5 },
		{ type: "color", key: "enamel", label: "Enamel", default: "#134a3e" },
	],
};
