import type { ExperimentMeta } from "../../types.js";

export const meta: ExperimentMeta = {
	slug: "fluted-glass-refractor",
	name: "Fluted Glass Refractor",
	styleFamily: "Glass & refraction",
	technique: "WebGL2",
	summary:
		"A pane of reeded glass over two drifting sunset blobs: every rib re-slices the shape, splits its edges into colour and carries a glare line you steer by dragging.",
	background: "own",
	tint: "#ff7a45",
	credits: [
		{
			title: "Fluted Glass Effect Editor",
			author: "Morflax",
			url: "https://x.com/morflax_com/status/2097669729859043410",
		},
	],
	controls: [
		{
			type: "select",
			key: "preset",
			label: "Preset",
			options: ["reeded", "ribbed diagonal", "frosted wave"],
			default: "reeded",
		},
		{
			type: "number",
			key: "width",
			label: "Flute width (px)",
			min: 14,
			max: 96,
			step: 1,
			default: 34,
		},
		{
			type: "number",
			key: "refraction",
			label: "Refraction",
			min: 0,
			max: 1.5,
			step: 0.01,
			default: 0.7,
		},
		{ type: "number", key: "frost", label: "Frost", min: 0, max: 1, step: 0.01, default: 0.06 },
		{ type: "number", key: "glare", label: "Glare", min: 0, max: 1.5, step: 0.01, default: 0.75 },
		{
			type: "number",
			key: "drift",
			label: "Drift speed",
			min: 0,
			max: 2,
			step: 0.05,
			default: 0.6,
		},
	],
};
