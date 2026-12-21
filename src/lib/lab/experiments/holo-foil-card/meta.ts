import type { ExperimentMeta } from "../../types.js";

export const meta: ExperimentMeta = {
	slug: "holo-foil-card",
	name: "Holo foil card",
	styleFamily: "Iridescent foil",
	technique: "CSS",
	summary:
		"A member card on holographic foil: spring tilt, a pastel rainbow band, a cursor glare and an embossed guilloche rosette, all from custom properties.",
	background: "own",
	tint: "#c4b5fd",
	credits: [
		{
			title: "Holo Card Effect",
			author: "Arlan",
			url: "https://x.com/arlanoska/status/2085761610862510242",
		},
	],
	controls: [
		{ type: "select", key: "foil", label: "Foil", options: ["holo", "silver"], default: "holo" },
		{ type: "number", key: "tilt", label: "Max tilt (deg)", min: 0, max: 28, step: 1, default: 16 },
		{ type: "number", key: "sheen", label: "Sheen", min: 0, max: 1, step: 0.05, default: 0.75 },
		{ type: "number", key: "glare", label: "Glare", min: 0, max: 1, step: 0.05, default: 0.7 },
		{ type: "number", key: "lobes", label: "Rosette lobes", min: 5, max: 17, step: 1, default: 11 },
		{
			type: "number",
			key: "bounce",
			label: "Spring bounce",
			min: 0,
			max: 0.9,
			step: 0.05,
			default: 0.4,
		},
	],
};
