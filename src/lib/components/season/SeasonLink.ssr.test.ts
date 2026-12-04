// @vitest-environment node
import { describe, it, expect } from "vitest";
import { render } from "svelte/server";
import SeasonLink from "./SeasonLink.svelte";

describe("SeasonLink (SSR)", () => {
	it("renders nothing on the server, so the prerendered home does not change", () => {
		const { body } = render(SeasonLink);
		expect(body).not.toContain("/christmas");
		expect(body.replace(/<!--[^]*?-->/g, "").trim()).toBe("");
	});
});
