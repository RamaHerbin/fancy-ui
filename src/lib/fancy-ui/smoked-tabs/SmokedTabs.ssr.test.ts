// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import SmokedTabs from "./SmokedTabs.svelte";

const options = [
	{ value: "a", label: "Alpha" },
	{ value: "b", label: "Beta" },
];

describe("SmokedTabs (SSR)", () => {
	it("renders the tablist, the tabs and the decorative canvas without the engine", () => {
		const { body } = render(SmokedTabs, { props: { options, value: "b", label: "Pick" } });
		expect(body).toContain('role="tablist"');
		expect(body).toContain('role="tab"');
		expect(body).toContain('aria-selected="true"');
		expect(body).toContain("data-glass-canvas");
		expect(body).toContain('aria-hidden="true"');
		expect(body).not.toContain('data-glass="on"');
	});

	it("is byte-identical across renders", () => {
		expect(render(SmokedTabs, { props: { options } }).body).toBe(
			render(SmokedTabs, { props: { options } }).body
		);
	});
});
