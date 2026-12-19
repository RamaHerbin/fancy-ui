// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import { createRawSnippet } from "svelte";
import BgSea from "./BgSea.svelte";
import { BG_SEA_PRESETS } from "./bg-sea-core.js";

describe("BgSea (SSR)", () => {
	it("renders the palette fallback, the canvas and the children, with no window access", () => {
		const heading = createRawSnippet(() => ({ render: () => "<h2>Over the sea</h2>" }));
		const { body } = render(BgSea, { props: { preset: "moon", children: heading } });
		expect(body).toContain("fancy-bg-sea-fallback");
		expect(body).toContain(BG_SEA_PRESETS.moon.accent);
		expect(body).toContain("<canvas");
		expect(body).toContain('aria-hidden="true"');
		expect(body).toContain("Over the sea");
		expect(body).not.toContain("data-ready");
	});
});
