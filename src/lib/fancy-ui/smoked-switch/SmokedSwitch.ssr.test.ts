// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import SmokedSwitch from "./SmokedSwitch.svelte";

describe("SmokedSwitch (SSR)", () => {
	it("renders the native switch, the canvas and the CSS knob without the engine", () => {
		const { body } = render(SmokedSwitch, { props: { checked: true, label: "Wi-Fi" } });
		expect(body).toContain('role="switch"');
		expect(body).toContain('aria-checked="true"');
		expect(body).toContain("data-glass-host");
		expect(body).toContain('data-state="checked"');
		expect(body).toMatch(/<canvas[^>]*aria-hidden="true"/);
		expect(body).toContain("fancy-smoked-switch-knob");
		expect(body).not.toContain('data-glass="on"');
	});

	it("is byte-identical across renders", () => {
		expect(render(SmokedSwitch).body).toBe(render(SmokedSwitch).body);
	});
});
