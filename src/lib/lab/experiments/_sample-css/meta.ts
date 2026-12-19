import type { ExperimentMeta } from "../../types.js";

export const meta: ExperimentMeta = {
	slug: "_sample-css",
	name: "Breathing bars",
	styleFamily: "sample",
	technique: "CSS",
	summary: "A row of bars swelling in turn: keyframes only, paused when inactive.",
	background: "dark",
	controls: [
		{ type: "color", key: "tint", label: "Tint", default: "#d8d4c8" },
		{ type: "number", key: "bars", label: "Bars", min: 3, max: 24, step: 1, default: 9 },
		{
			type: "number",
			key: "period",
			label: "Period (s)",
			min: 0.4,
			max: 4,
			step: 0.1,
			default: 1.6,
		},
		{ type: "boolean", key: "rounded", label: "Rounded", default: true },
	],
};
