import { describe, expect, it } from "vitest";
import {
	MOLTEN_KINDS,
	MOLTEN_LOOK,
	MOLTEN_MAX_DROPS,
	MOLTEN_UNIFORMS,
	MOLTEN_VERTEX_SOURCE,
	moltenFragmentSource,
} from "./molten-shader.js";

const src = moltenFragmentSource();

describe("molten shader source", () => {
	it("is GLSL ES 3.00 with a declared output", () => {
		expect(src.startsWith("#version 300 es\n")).toBe(true);
		expect(MOLTEN_VERTEX_SOURCE.startsWith("#version 300 es\n")).toBe(true);
		expect(src).toContain("out vec4 fragColor;");
		expect(src).toContain("void main()");
	});

	it("declares every uniform the engine sets, and no other", () => {
		const declared = new Set<string>();
		for (const m of src.matchAll(/^uniform\s+\w+\s+([^;]+);/gm)) {
			for (const name of m[1]!.split(",")) declared.add(name.trim().replace(/\[.*\]$/, ""));
		}
		expect([...declared].sort()).toEqual([...MOLTEN_UNIFORMS].sort());
		expect(src).toContain(`uniform vec4 uDrop[${MOLTEN_MAX_DROPS}];`);
	});

	it("injects every look constant as a finite float", () => {
		for (const [k, v] of Object.entries(MOLTEN_LOOK)) {
			expect(Number.isFinite(v)).toBe(true);
			expect(src).toContain(`const float ${k} = ${v.toFixed(5)};`);
		}
	});

	it("uses no identifier in capitals that it does not define", () => {
		const defined = new Set([...Object.keys(MOLTEN_LOOK), "MAX_STEPS", "RIBBONS", "MAX_DROPS"]);
		const body = src.replace(/^#version.*$/m, "");
		for (const m of body.matchAll(/\b([A-Z][A-Z0-9_]{2,})\b/g)) {
			expect(defined.has(m[1]!), m[1]).toBe(true);
		}
	});

	it("keeps braces and parentheses balanced", () => {
		const n = (c: string) => src.split(c).length - 1;
		expect(n("{")).toBe(n("}"));
		expect(n("(")).toBe(n(")"));
	});

	it("never squares with pow(), whose negative base is undefined in GLSL ES", () => {
		expect(src).not.toMatch(/pow\([^()]*(?:\([^()]*\)[^()]*)*,\s*2\.0\)/);
	});

	it("never divides by the bare capsule length, which is 0 on a square host", () => {
		expect(src).not.toMatch(/\/\s*\(2\.0 \* uL\)/);
		expect(src).toContain("max(2.0 * uL, 1e-3)");
	});

	it("matches the kinds the engine sends", () => {
		expect(MOLTEN_KINDS).toEqual({ button: 0, switch: 1, slider: 2 });
		expect(src).toContain("uKind == 0");
		expect(src).toContain("uKind == 1");
	});
});
