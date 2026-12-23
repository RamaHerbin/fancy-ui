import { describe, expect, it } from "vitest";
import { buildBrief } from "./brief.js";
import type { FrameworkVariant } from "$lib/server/variants.js";
import type { Reference } from "./types.js";

const entry: Reference = {
	id: "leaning-button",
	slug: "leaning-button",
	title: "Leaning Button",
	summary: "A button that leans toward the pointer.",
	creator: "Someone",
	sourceUrl: "https://example.test/ref",
	addedAt: "2026-09-26",
	verifiedAt: "2026-10-03",
	status: "published",
	interactionTags: ["hover"],
	styleTags: ["tactile"],
	approachTags: ["css"],
	tint: "#ffffff",
	codeAvailability: "open-source",
	analysis: {
		why: "It leans toward the cursor.",
		whenToUse: "One primary action.",
		watch: "No hover on touch.",
		clues: ["pointer distance → translate", "spring return"],
	},
	components: [{ slug: "magnetic-button", note: "Pulls its content only." }],
};

function variant(framework: FrameworkVariant["framework"], over: Partial<FrameworkVariant> = {}) {
	return {
		framework,
		package: `fancy-ui-${framework}`,
		exports: ["MagneticButton"],
		importLine: `import { MagneticButton } from "fancy-ui-${framework}";`,
		installLine: `pnpm add fancy-ui-${framework}`,
		copyLine: null,
		copyImportLine: null,
		docsUrl: "/docs/components/magnetic-button",
		sourceUrl: "https://example.test/src",
		packageUrl: "https://example.test/pkg",
		availability: "available",
		note: null,
		...over,
	} satisfies FrameworkVariant;
}

const variants = {
	"magnetic-button": [
		variant("svelte"),
		variant("react"),
		variant("vue", {
			installLine: null,
			availability: "source-only",
			note: "fancy-ui-vue is not on npm yet — the port lives in the repository.",
		}),
	],
};

describe("buildBrief", () => {
	it("carries the title, the absolute reference URL, the analysis and the clues", () => {
		const text = buildBrief(entry, "svelte", variants);
		expect(text.split("\n")[0]).toBe("Leaning Button");
		expect(text).toContain("Reference: https://fancy-ui.rama.app/lab/leaning-button");
		expect(text).toContain("Source: https://example.test/ref");
		expect(text).toContain("By: Someone");
		expect(text).toContain("Pattern: Hover · Tactile");
		expect(text).toContain("One way to build it: CSS");
		expect(text).toContain("It leans toward the cursor.");
		expect(text).toContain("One primary action.");
		expect(text).toContain("No hover on touch.");
		expect(text).toContain("- spring return");
		expect(text).toMatch(/original adaptation/);
	});

	it("prints the chosen framework's lines only", () => {
		const text = buildBrief(entry, "react", variants);
		expect(text).toContain("Closest FancyUI components (React)");
		expect(text).toContain("Install: pnpm add fancy-ui-react");
		expect(text).toContain('Import: import { MagneticButton } from "fancy-ui-react";');
		expect(text).not.toContain("fancy-ui-svelte");
	});

	it("prints the note instead of an install line for a source-only port", () => {
		const text = buildBrief(entry, "vue", variants);
		expect(text).not.toContain("Install:");
		expect(text).toContain("Note: fancy-ui-vue is not on npm yet");
	});

	it("omits absent fields and the components block when nothing is verified", () => {
		const bare: Reference = {
			...entry,
			codeAvailability: "unknown",
			analysis: { ...entry.analysis, clues: [] },
			components: [{ slug: "nothing-here", note: "Close." }],
		};
		const text = buildBrief(bare, "svelte", {});
		expect(text).toContain("Source: https://example.test/ref");
		expect(text).not.toContain("Code of the reference");
		expect(text).not.toContain("Implementation clues");
		expect(text).not.toContain("FancyUI components");
		expect(text).not.toContain("undefined");
	});
});
