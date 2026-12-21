import type { ExperimentMeta } from "../../types.js";

export const meta: ExperimentMeta = {
	slug: "peel-off-sticker",
	name: "Peel-off sticker",
	styleFamily: "tactile paper",
	technique: "CSS clip-path + SVG filters",
	summary:
		"Drag the curled corner: a paper sticker folds back along a true fold line, reveals a dithered strip and drops aside.",
	background: "own",
	tint: "#ff5a36",
	credits: [
		{
			title: "Don't Peel Me Off Sticker",
			author: "Naz",
			url: "https://x.com/nazyurtal/status/2116859263633019108",
		},
	],
	controls: [
		{ type: "color", key: "ink", label: "Ink", default: "#e2461d" },
		{
			type: "number",
			key: "curl",
			label: "Resting curl",
			min: 0,
			max: 0.45,
			step: 0.01,
			default: 0.27,
		},
		{
			type: "number",
			key: "threshold",
			label: "Lift-off at (peeled share)",
			min: 0.3,
			max: 0.8,
			step: 0.05,
			default: 0.5,
		},
		{
			type: "number",
			key: "spring",
			label: "Spring stiffness",
			min: 80,
			max: 600,
			step: 10,
			default: 260,
		},
		{
			type: "number",
			key: "grain",
			label: "Paper grain",
			min: 0,
			max: 1,
			step: 0.05,
			default: 0.6,
		},
		{
			type: "select",
			key: "message",
			label: "Hidden message",
			options: ["YOU PEEKED.", "STILL HERE.", "NOTHING TO SEE."],
			default: "YOU PEEKED.",
		},
	],
};
