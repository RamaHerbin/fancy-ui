// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import MoltenSwitch from "./MoltenSwitch.svelte";

describe("MoltenSwitch (SSR)", () => {
	it("renders the native switch, the canvas and the thumb without the engine", () => {
		const { body } = render(MoltenSwitch, { props: { checked: true, label: "Wi-Fi" } });
		expect(body).toContain('role="switch"');
		expect(body).toContain('aria-checked="true"');
		expect(body).toContain('data-state="checked"');
		expect(body).toMatch(/<canvas[^>]*aria-hidden="true"/);
		expect(body).toContain("fancy-molten-switch-thumb");
		expect(body).toContain("--molten-switch-rest-x");
		expect(body).not.toContain("data-molten");
	});

	it("is byte-identical across renders", () => {
		expect(render(MoltenSwitch).body).toBe(render(MoltenSwitch).body);
	});
});
