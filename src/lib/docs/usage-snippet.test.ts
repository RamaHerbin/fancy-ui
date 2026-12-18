import { describe, expect, it } from "vitest";
import { FULL_PARENT_SLUGS, usageSnippet } from "./usage-snippet.js";

describe("usageSnippet", () => {
	it("wraps a full-parent component in the parent it needs", () => {
		const code = usageSnippet({ slug: "meteors", importList: "Meteors", tag: "Meteors" });
		expect(code).toContain("import { Meteors } from 'fancy-ui-svelte';");
		expect(code).toMatch(
			/<div class="relative [^"]*\boverflow-hidden\b[^"]*">\n {2}<Meteors \/>\n<\/div>/
		);
		expect(code).toContain("h-64");
	});

	it("keeps the attributes inside the wrapper", () => {
		const code = usageSnippet({
			slug: "ripple",
			importList: "Ripple",
			tag: "Ripple",
			attrs: "count={4}",
		});
		expect(code).toContain("  <Ripple count={4} />");
	});

	it("leaves an ordinary component as a bare tag", () => {
		const code = usageSnippet({ slug: "badge", importList: "Badge", tag: "Badge" });
		expect(code).toBe(
			`<script lang="ts">\n  import { Badge } from 'fancy-ui-svelte';\n</script>\n\n<Badge />`
		);
	});

	it("covers every background and the overlays the llms rules name", () => {
		for (const slug of [
			"bg-falling-stars",
			"bg-stars",
			"flickering-grid",
			"matrix-rain",
			"mosaic-glow",
			"snowfall",
			"sparkles",
			"border-beam",
			"glow-border",
			"neon-border",
			"glowing-effect",
			"ripple",
			"meteors",
			"fluid-cursor",
			"image-trail-cursor",
		]) {
			expect(FULL_PARENT_SLUGS.has(slug)).toBe(true);
		}
	});
});
