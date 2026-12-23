import type { Reference } from "../types.js";

const entry: Reference = {
	id: "liquid-otp-verification",
	slug: "liquid-otp-verification",
	title: "Liquid OTP Verification Screen",
	summary: "A six-digit code field where the caret behaves like a drop of liquid.",
	creator: "Divyansh",
	handle: "wtfdivyansh",
	sourceUrl: "https://x.com/wtfdivyansh/status/2132358762275164604",
	addedAt: "2026-12-22",
	verifiedAt: "2026-12-22",
	status: "published",
	interactionTags: ["type"],
	styleTags: ["liquid", "minimal"],
	approachTags: ["svg", "css"],
	tint: "#f2e2b8",
	codeAvailability: "unknown",
	analysis: {
		why: "Typing a code is a wait dressed as a task, and here the wait has weight. The active slot is marked by a pooled drop rather than a blinking line, so the eye follows a substance from box to box.",
		whenToUse:
			"Sign-in and payment confirmation: short, high-attention steps where one careful detail is noticed.",
		watch:
			"Paste and one-time-code autofill must keep working, which means a real input underneath. Say errors in words as well as in colour.",
		clues: [
			"blur then alpha threshold = shapes that merge",
			"a stiff head and a loose tail stretch the drop",
			"keep digits outside the filter so they stay sharp",
			"one real input with one-time-code autocomplete",
		],
	},
	curatedRank: 5,
	collections: ["controls"],
	components: [
		{ slug: "liquid-text", note: "Uses a liquid distortion on words; it is not a field." },
		{ slug: "input", note: "The plain text field to start from; it has no split slots." },
	],
};

export default entry;
