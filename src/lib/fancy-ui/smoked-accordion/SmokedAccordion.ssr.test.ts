// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import SmokedAccordionHarness from "./SmokedAccordionHarness.test.svelte";

describe("SmokedAccordion (SSR)", () => {
	it("renders headings, buttons, regions and one decorative canvas without the engine", () => {
		const { body } = render(SmokedAccordionHarness, { props: { value: "item-0" } });
		expect(body).toContain("data-glass-host");
		expect(body.match(/<canvas/g)).toHaveLength(1);
		expect(body).toContain('aria-hidden="true"');
		expect(body.match(/role="heading"/g)).toHaveLength(3);
		expect(body.match(/role="region"/g)).toHaveLength(1);
		expect(body).toContain('aria-expanded="true"');
		expect(body).toContain('hidden="until-found"');
		expect(body).not.toContain('data-glass="on"');
	});

	it("is byte-identical across renders", () => {
		expect(render(SmokedAccordionHarness).body).toBe(render(SmokedAccordionHarness).body);
	});
});
