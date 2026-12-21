import type { ExperimentMeta } from "../../types.js";

export const meta: ExperimentMeta = {
	slug: "thermal-trail-ticket",
	name: "Thermal trail ticket",
	styleFamily: "Thermal imaging",
	technique: "WebGL2",
	summary:
		"A die-cut event ticket that reads the pointer like a heat camera: lingering goes white-hot, the trail cools back to blue.",
	background: "own",
	tint: "#ff8a1f",
	credits: [
		{
			title: "Ticket UI",
			author: "Ankur",
			url: "https://x.com/ankur5ahu/status/2082743094550913309",
		},
	],
	controls: [
		{
			type: "select",
			key: "palette",
			label: "Palette",
			options: ["thermal", "ironbow", "arctic"],
			default: "thermal",
		},
		{ type: "number", key: "cooling", label: "Cooling", min: 0.3, max: 3, step: 0.05, default: 1 },
		{ type: "number", key: "spread", label: "Spread", min: 0, max: 1, step: 0.01, default: 0.45 },
		{ type: "number", key: "brush", label: "Brush", min: 0.5, max: 2, step: 0.05, default: 1 },
		{ type: "number", key: "dwell", label: "Dwell gain", min: 0, max: 4, step: 0.1, default: 1.6 },
		{ type: "boolean", key: "idle", label: "Body heat when idle", default: true },
	],
};
