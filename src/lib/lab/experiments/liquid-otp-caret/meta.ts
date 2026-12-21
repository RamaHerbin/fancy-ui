import type { ExperimentMeta } from "../../types.js";

export const meta: ExperimentMeta = {
	slug: "liquid-otp-caret",
	name: "Liquid OTP caret",
	styleFamily: "liquid UI",
	technique: "SVG filters",
	summary:
		"A six-slot code field whose ivory caret is a droplet that necks between slots, drips red on a wrong code and pools into a pill on the right one.",
	background: "own",
	tint: "#f2e6c9",
	credits: [
		{
			title: "Liquid OTP Verification Screen",
			author: "Divyansh",
			url: "https://x.com/wtfdivyansh/status/2132358762275164604",
		},
	],
	controls: [
		{ type: "number", key: "goo", label: "Viscosity", min: 0.5, max: 1.6, step: 0.05, default: 1 },
		{ type: "number", key: "lag", label: "Caret drag", min: 0, max: 0.9, step: 0.05, default: 0.6 },
		{
			type: "number",
			key: "drip",
			label: "Drip length",
			min: 0.3,
			max: 1.4,
			step: 0.05,
			default: 0.85,
		},
		{
			type: "number",
			key: "paste",
			label: "Paste pace (ms)",
			min: 30,
			max: 200,
			step: 5,
			default: 80,
		},
		{ type: "color", key: "ivory", label: "Liquid", default: "#efe6d2" },
		{ type: "color", key: "tint", label: "Verified tint", default: "#a3dcb0" },
	],
};
