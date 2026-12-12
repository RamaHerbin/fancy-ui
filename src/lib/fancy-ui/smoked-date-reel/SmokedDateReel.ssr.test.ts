// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import SmokedDateReel from "./SmokedDateReel.svelte";

describe("SmokedDateReel (SSR)", () => {
	it("renders the wheels, the canvas and the CSS lens without the engine", () => {
		const { body } = render(SmokedDateReel, {
			props: { value: "2026-03-09", locale: "en-GB", name: "when" },
		});
		expect(body).toMatch(/<canvas[^>]*aria-hidden="true"/);
		expect(body).toContain("data-glass-canvas");
		expect(body.match(/role="spinbutton"/g)).toHaveLength(3);
		expect(body).toContain('aria-valuenow="9"');
		expect(body).toContain('aria-valuetext="March"');
		expect(body).toContain('value="2026-03-09"');
		expect(body).toContain("fancy-smoked-date-reel-lens");
		expect(body).not.toContain('data-glass="on"');
	});

	it("is byte-identical across renders", () => {
		const props = { value: "2026-03-09T10:30", mode: "datetime" as const };
		expect(render(SmokedDateReel, { props }).body).toBe(render(SmokedDateReel, { props }).body);
	});
});
