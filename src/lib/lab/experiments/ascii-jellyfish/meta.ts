import type { ExperimentMeta } from "../../types.js";

export const meta: ExperimentMeta = {
	slug: "ascii-jellyfish",
	name: "ASCII Jellyfish",
	styleFamily: "Text art",
	technique: "Canvas 2D",
	summary:
		"A procedural jellyfish drawn only with monospace glyphs: a pulsing scalloped bell, eight verlet tentacles and an additive glow on a dark teal grid.",
	background: "own",
	tint: "#2dd4bf",
	credits: [
		{
			title: "ASCII Jellyfish Drift",
			author: "Kailash",
			url: "https://x.com/kail_designs/status/2126013891524378719",
		},
	],
	controls: [
		{
			type: "number",
			key: "pulse",
			label: "Pulse period (s)",
			min: 1.6,
			max: 5,
			step: 0.1,
			default: 2.6,
		},
		{ type: "number", key: "cell", label: "Cell width (px)", min: 6, max: 14, step: 1, default: 8 },
		{
			type: "number",
			key: "reach",
			label: "Tentacle length",
			min: 0.5,
			max: 1.6,
			step: 0.05,
			default: 1,
		},
		{
			type: "number",
			key: "skittish",
			label: "Skittishness",
			min: 0,
			max: 2,
			step: 0.05,
			default: 1,
		},
		{ type: "number", key: "glow", label: "Glow", min: 0, max: 1.5, step: 0.05, default: 0.85 },
		{ type: "color", key: "fringe", label: "Fringe colour", default: "#8f6bff" },
	],
};
