// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import SmokedSearch from "./SmokedSearch.svelte";

const items = [{ value: "a", label: "Alpha" }];

describe("SmokedSearch (SSR)", () => {
	it("renders a closed combobox and the decorative canvas without the engine", () => {
		const { body } = render(SmokedSearch, { props: { items, label: "Find" } });
		expect(body).toContain('role="combobox"');
		expect(body).toContain('aria-expanded="false"');
		expect(body).toContain("data-glass-canvas");
		expect(body).toContain('role="status"');
		expect(body).not.toContain('role="listbox"');
		expect(body).not.toContain('data-glass="on"');
	});

	it("is byte-identical across renders", () => {
		expect(render(SmokedSearch, { props: { items } }).body).toBe(
			render(SmokedSearch, { props: { items } }).body
		);
	});
});
