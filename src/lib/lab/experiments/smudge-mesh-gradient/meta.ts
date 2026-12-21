import type { ExperimentMeta } from "../../types.js";

export const meta: ExperimentMeta = {
	slug: "smudge-mesh-gradient",
	name: "Smudge mesh gradient",
	styleFamily: "vivid gradient",
	technique: "WebGL2",
	summary:
		"A full-bleed OKLab mesh gradient whose colour pins you drag like wet paint, leaving smears that relax back.",
	background: "own",
	tint: "#e86bff",
	credits: [
		{
			title: "Mesh Gradient Drawing Tool",
			author: "Isaiah",
			url: "https://x.com/eyexayuh/status/2107517313943564771",
		},
	],
	controls: [
		{
			type: "select",
			key: "palette",
			label: "Palette",
			options: ["sea", "dusk", "citrus", "orchid"],
			default: "sea",
		},
		{ type: "number", key: "pins", label: "Pins", min: 3, max: 8, step: 1, default: 6 },
		{ type: "number", key: "falloff", label: "Falloff", min: 1.2, max: 6, step: 0.1, default: 2.6 },
		{ type: "number", key: "smudge", label: "Smudge", min: 0, max: 2.5, step: 0.05, default: 1 },
		{ type: "number", key: "relax", label: "Relax (s)", min: 0.8, max: 8, step: 0.1, default: 3 },
		{ type: "number", key: "grain", label: "Grain", min: 0, max: 2, step: 0.05, default: 0.6 },
	],
};
