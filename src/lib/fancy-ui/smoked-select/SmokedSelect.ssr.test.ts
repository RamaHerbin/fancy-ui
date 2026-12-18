// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import SmokedSelect from "./SmokedSelect.svelte";

const options = [{ value: "a", label: "Alpha" }];

describe("SmokedSelect (SSR)", () => {
	it("renders a closed combobox and the decorative canvas without the engine", () => {
		const { body } = render(SmokedSelect, { props: { options, label: "Pick", name: "p" } });
		expect(body).toContain('role="combobox"');
		expect(body).toContain('aria-expanded="false"');
		expect(body).toContain("data-glass-canvas");
		expect(body).toContain('name="p"');
		expect(body).not.toContain('role="listbox"');
		expect(body).not.toContain('data-glass="on"');
	});

	it("is byte-identical across renders", () => {
		expect(render(SmokedSelect, { props: { options } }).body).toBe(
			render(SmokedSelect, { props: { options } }).body
		);
	});
});
