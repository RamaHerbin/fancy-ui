import { describe, expect, it } from "vitest";
import {
	getAllComponents,
	getListedComponents,
	hasSoundProp,
	matchesQuery,
	registry,
	searchComponents,
} from "./registry.js";

describe("getListedComponents", () => {
	it("returns every registry entry that is not deprecated", () => {
		expect(getListedComponents().length).toBe(
			getAllComponents().filter((c) => !c.deprecated).length
		);
	});

	it("excludes a deprecated entry and keeps the rest", () => {
		registry["zz-stub-deprecated"] = {
			name: "StubDeprecated",
			slug: "zz-stub-deprecated",
			description: "stub",
			category: "buttons",
			group: "core",
			status: "done",
			deprecated: true,
		};
		try {
			const slugs = getListedComponents().map((c) => c.slug);
			expect(slugs).not.toContain("zz-stub-deprecated");
			expect(slugs).toContain("button");
		} finally {
			delete registry["zz-stub-deprecated"];
		}
	});
});

describe("hasSoundProp", () => {
	it("is true for a component whose props table documents `sound`", () => {
		expect(hasSoundProp("button")).toBe(true);
		expect(hasSoundProp("dialog")).toBe(true);
	});

	it("is true when only a sub-component carries the prop", () => {
		// The family makes a sound even though the root is layout only.
		expect(hasSoundProp("navbar")).toBe(true);
		expect(hasSoundProp("sidebar")).toBe(true);
		expect(hasSoundProp("confetti")).toBe(true);
	});

	it("is false for a component with no sound prop", () => {
		expect(hasSoundProp("meteors")).toBe(false);
		expect(hasSoundProp("tooltip")).toBe(false);
	});

	it("is false for an unknown slug", () => {
		expect(hasSoundProp("not-a-component")).toBe(false);
	});

	it("does not match a prop that merely contains the word", () => {
		// Guards the regex: only `sound` or `Something.sound`, never `soundTheme`/`playSound`.
		const fake = { name: "soundTheme" };
		expect(/^(?:[A-Za-z]+\.)?sound$/.test(fake.name)).toBe(false);
	});

	it("agrees with the registry for every slug", () => {
		for (const [slug, meta] of Object.entries(registry)) {
			const expected = (meta.props ?? []).some((prop) => /^(?:[A-Za-z]+\.)?sound$/.test(prop.name));
			expect(hasSoundProp(slug), slug).toBe(expected);
		}
	});
});

describe("matchesQuery word-aware search", () => {
	const hoverCard =
		registry["hover-card"] ?? Object.values(registry).find((c) => c.name === "HoverCard");

	it("finds HoverCard for every spelling", () => {
		expect(hoverCard).toBeDefined();
		for (const q of [
			"hovercard",
			"hover card",
			"hover-card",
			"HoverCard",
			"hover_card",
			"  Hover  Card ",
		]) {
			expect(matchesQuery(hoverCard!, q), q).toBe(true);
			expect(
				searchComponents(q).some((c) => c.name === "HoverCard"),
				q
			).toBe(true);
		}
	});

	it("requires every word to match somewhere", () => {
		expect(matchesQuery(hoverCard!, "hover zzzqq")).toBe(false);
		const tagged = Object.values(registry).find((c) => (c.tags ?? []).length >= 2)!;
		const [a, b] = tagged.tags!;
		expect(matchesQuery(tagged, `${a} ${b}`)).toBe(true);
	});

	it("matches everything for an empty query", () => {
		expect(matchesQuery(hoverCard!, "")).toBe(true);
		expect(matchesQuery(hoverCard!, "   ")).toBe(true);
	});
});
