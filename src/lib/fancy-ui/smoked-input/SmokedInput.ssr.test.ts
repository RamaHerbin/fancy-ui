// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import SmokedInput from "./SmokedInput.svelte";

describe("SmokedInput (SSR)", () => {
	it("renders the field, the input and the decorative canvas without the engine", () => {
		const { body } = render(SmokedInput, { props: { value: "x", label: "Name" } });
		expect(body).toContain("data-glass-host");
		expect(body).toContain("data-glass-canvas");
		expect(body).toContain('aria-hidden="true"');
		expect(body).toContain('aria-label="Name"');
		expect(body).toContain('aria-label="Clear"');
		expect(body).not.toContain('data-glass="on"');
	});

	it("is byte-identical across renders", () => {
		expect(render(SmokedInput).body).toBe(render(SmokedInput).body);
	});
});
