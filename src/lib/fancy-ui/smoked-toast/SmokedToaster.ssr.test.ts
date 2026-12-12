// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import SmokedToaster from "./SmokedToaster.svelte";
import { smokedToast } from "./smoked-toast.svelte.js";

describe("SmokedToaster (SSR)", () => {
	it("renders without the engine and smokedToast is a no-op on the server", () => {
		expect(smokedToast("Server")).toBe("");
		const { body } = render(SmokedToaster);
		expect(body).not.toContain("Server");
		expect(body).not.toContain('data-glass="on"');
	});
});
