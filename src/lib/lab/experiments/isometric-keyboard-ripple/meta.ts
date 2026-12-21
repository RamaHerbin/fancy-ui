import type { ExperimentMeta } from "../../types.js";

export const meta: ExperimentMeta = {
	slug: "isometric-keyboard-ripple",
	name: "Isometric keyboard ripple",
	styleFamily: "line art",
	technique: "SVG",
	summary:
		"A line-drawn isometric key deck: keys sink under the pointer or your typing, and each press sends a sprung wave through its neighbours.",
	background: "own",
	tint: "#7aa7ff",
	credits: [
		{
			title: "Isometric Typing Laptop Sketch",
			author: "Shahid",
			url: "https://x.com/shahidux/status/2107353315973665239",
		},
	],
	controls: [
		{
			type: "number",
			key: "intensity",
			label: "Intensity",
			min: 0.3,
			max: 1.6,
			step: 0.05,
			default: 1,
		},
		{
			type: "number",
			key: "speed",
			label: "Wave speed (keys/s)",
			min: 4,
			max: 30,
			step: 1,
			default: 12,
		},
		{
			type: "number",
			key: "damping",
			label: "Spring damping",
			min: 0.15,
			max: 1,
			step: 0.01,
			default: 0.4,
		},
		{
			type: "select",
			key: "theme",
			label: "Theme",
			options: ["blueprint", "graphite"],
			default: "blueprint",
		},
		{ type: "boolean", key: "autotype", label: "Types by itself when idle", default: true },
	],
};
