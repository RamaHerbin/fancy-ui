// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import BgSea from "./BgSea.vue";
import { BG_SEA_PRESETS } from "./bg-sea-core.js";

describe("BgSea (SSR)", () => {
	it("renders the palette fallback, the canvas and the children, with no window access", async () => {
		const body = await renderToString(
			createSSRApp({
				render: () => h(BgSea, { preset: "moon" }, { default: () => h("h2", "Over the sea") }),
			})
		);
		expect(body).toContain("fancy-bg-sea-fallback");
		expect(body).toContain(BG_SEA_PRESETS.moon.accent);
		expect(body).toContain("<canvas");
		expect(body).toContain('aria-hidden="true"');
		expect(body).toContain("Over the sea");
		expect(body).not.toContain("data-ready");
	});
});
