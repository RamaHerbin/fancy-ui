// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import Harness from "./SmokedDialogHarness.test.svelte";

describe("SmokedDialog (SSR)", () => {
	it("renders the trigger only, without the engine", () => {
		const { body } = render(Harness);
		expect(body).toContain('aria-haspopup="dialog"');
		expect(body).toContain('aria-expanded="false"');
		expect(body).not.toContain('role="dialog"');
		expect(body).not.toContain('data-glass="on"');
	});

	it("is byte-identical across renders", () => {
		expect(render(Harness).body).toBe(render(Harness).body);
	});
});
