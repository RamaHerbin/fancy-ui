import type { ExperimentMeta } from "../../types.js";

export const meta: ExperimentMeta = {
	slug: "pixel-ripple-button",
	name: "Pixel Ripple Button",
	styleFamily: "Pixel & dither",
	technique: "Canvas 2D",
	summary:
		"A cobalt button tiled in dithered square cells: rings of light ripple out from the pointer, a click flips an ivory ring and leaves sparkles.",
	background: "light",
	controls: [
		{ type: "number", key: "cell", label: "Cell size (px)", min: 3, max: 10, step: 1, default: 5 },
		{
			type: "number",
			key: "spread",
			label: "Wave speed",
			min: 0.4,
			max: 2,
			step: 0.05,
			default: 1,
		},
		{
			type: "number",
			key: "decay",
			label: "Ring life",
			min: 0.4,
			max: 2.5,
			step: 0.05,
			default: 1,
		},
		{
			type: "number",
			key: "shimmer",
			label: "Idle shimmer",
			min: 0,
			max: 1,
			step: 0.05,
			default: 0.5,
		},
		{ type: "number", key: "glow", label: "Glow", min: 0, max: 1.5, step: 0.05, default: 1 },
	],
};
