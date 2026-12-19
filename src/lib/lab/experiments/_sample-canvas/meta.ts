import type { ExperimentMeta } from "../../types.js";

export const meta: ExperimentMeta = {
	slug: "_sample-canvas",
	name: "Orbit field",
	styleFamily: "sample",
	technique: "Canvas 2D",
	summary: "Dots on nested orbits drawn on a sized, DPR-aware canvas with a stoppable loop.",
	background: "own",
	controls: [
		{ type: "number", key: "count", label: "Dots", min: 12, max: 400, step: 1, default: 140 },
		{ type: "number", key: "speed", label: "Speed", min: 0, max: 3, step: 0.05, default: 1 },
		{
			type: "select",
			key: "palette",
			label: "Palette",
			options: ["ember", "ice", "mono"],
			default: "ember",
		},
		{ type: "boolean", key: "trails", label: "Trails", default: true },
	],
};
