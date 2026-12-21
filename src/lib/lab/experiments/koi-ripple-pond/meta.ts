import type { ExperimentMeta } from "../../types.js";

export const meta: ExperimentMeta = {
	slug: "koi-ripple-pond",
	name: "Koi Ripple Pond",
	styleFamily: "Pastel naturalism",
	technique: "WebGL2",
	summary:
		"A top-down pastel pond: a wave-equation height field refracts a procedural pebble floor while a school of segmented koi flocks, flees ripples and chases food.",
	background: "own",
	tint: "#f7a08c",
	credits: [
		{
			title: "Komorebi Zen Koi Pond",
			author: "siddharth",
			url: "https://x.com/buildwithsid/status/2106763583250108511",
		},
	],
	controls: [
		{ type: "number", key: "koi", label: "Koi", min: 8, max: 16, step: 1, default: 12 },
		{
			type: "number",
			key: "ripple",
			label: "Ripple force",
			min: 0.3,
			max: 2,
			step: 0.05,
			default: 1,
		},
		{
			type: "number",
			key: "calm",
			label: "Water calm",
			min: 0,
			max: 1,
			step: 0.01,
			default: 0.45,
		},
		{
			type: "number",
			key: "refraction",
			label: "Refraction",
			min: 0,
			max: 2,
			step: 0.05,
			default: 1,
		},
		{ type: "number", key: "petals", label: "Petal fall", min: 0, max: 3, step: 0.1, default: 1 },
		{
			type: "select",
			key: "palette",
			label: "Water",
			options: ["spring", "jade", "dusk"],
			default: "spring",
		},
	],
};
