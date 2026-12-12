// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import SmokedToaster from "./SmokedToaster.vue";
import { smokedToast } from "./smoked-toast.js";

describe("SmokedToaster (SSR)", () => {
	it("renders without the engine and smokedToast is a no-op on the server", async () => {
		expect(smokedToast("Server")).toBe("");
		const html = await renderToString(createSSRApp(SmokedToaster));
		expect(html).not.toContain("Server");
		expect(html).not.toContain('data-glass="on"');
		expect(html).not.toContain("<canvas");
		expect(html).not.toContain("aria-live");
	});
});
