/**
 * Guard: the default scene of every component page shows something.
 *
 * The hero preview (and the gallery thumbnail captured from it) comes from one of
 * two paths in DemoRenderer:
 *
 *   - skipDirectRender: an example file renders (BasicUsage, or the
 *     PREVIEW_EXAMPLE override). preview-resolution.test.ts already proves the
 *     file exists; this file checks it holds markup, not only imports.
 *   - the generic path: the bare component renders with defaultProps and no
 *     children. This is where empty heroes came from (an overlay with nothing to
 *     frame, a text effect reduced to one small word), so every generic slug is
 *     rendered here and must produce visible content: text, a canvas, an svg, an
 *     image or a form control.
 *
 * jsdom has no layout or paint, so this is a floor, not a visual check: it
 * catches a hero that renders nothing at all. The pixel-level sweep is
 * tests/e2e/preview-health.spec.ts (slow, CI only).
 */

import { cleanup, render, waitFor } from "@testing-library/svelte";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { registry } from "$lib/fancy-ui/registry.js";
import en from "$lib/i18n/messages/en.js";
import DemoRenderer, { PREVIEW_EXAMPLE, skipDirectRender } from "./DemoRenderer.svelte";

beforeAll(() => {
	// jsdom has no layout engine: stub what the canvas components touch on mount.
	vi.stubGlobal(
		"ResizeObserver",
		class {
			observe() {}
			unobserve() {}
			disconnect() {}
		}
	);
	vi.stubGlobal(
		"IntersectionObserver",
		class {
			observe() {}
			unobserve() {}
			disconnect() {}
			takeRecords() {
				return [];
			}
		}
	);
	HTMLCanvasElement.prototype.getContext = (() => null) as any;
});

afterEach(cleanup);

const slugs = Object.values(registry).map((c) => c.slug);
const genericSlugs = slugs.filter((s) => !skipDirectRender.has(s)).sort();

const exampleSources = import.meta.glob("./examples/*/*.svelte", {
	query: "?raw",
	import: "default",
	eager: true,
}) as Record<string, string>;

/** Markup left once the script and style blocks and comments are gone. */
function markupOf(source: string): string {
	return source
		.replace(/<script[\s\S]*?<\/script>/g, "")
		.replace(/<style[\s\S]*?<\/style>/g, "")
		.replace(/<!--[\s\S]*?-->/g, "")
		.trim();
}

const VISIBLE = "canvas, svg, img, input, textarea, select, button, video";
/** Inline paint that jsdom keeps: box-shadow star fields, gradient or colour fills. */
const PAINTED = /box-shadow|background/;

/**
 * Generic slugs whose only paint is something jsdom drops, each with the reason.
 * Keep this short: an entry here is a hero this test cannot see.
 */
const PAINT_JSDOM_CANNOT_SEE: Record<string, string> = {
	"bg-stars": "stars are multi-value box-shadow dots, which jsdom's style parser discards",
};

function hasVisibleContent(root: HTMLElement): boolean {
	if ((root.textContent ?? "").replace(/\s+/g, "").length > 0) return true;
	if (root.querySelector(VISIBLE)) return true;
	return [...root.querySelectorAll<HTMLElement>("[style]")].some((el) =>
		PAINTED.test(el.getAttribute("style") ?? "")
	);
}

describe("default scene", () => {
	it("keeps the generic path to a known handful", () => {
		// Sanity: the split exists. Most pages render an example.
		expect(genericSlugs.length).toBeGreaterThan(0);
		expect(genericSlugs.length).toBeLessThan(slugs.length / 2);
	});

	it.each([...skipDirectRender].sort())("%s renders an example with markup", (slug) => {
		const name = PREVIEW_EXAMPLE[slug] ?? "BasicUsage";
		const source = exampleSources[`./examples/${slug}/${name}.svelte`];
		expect(source, `${slug}/${name}.svelte`).toBeDefined();
		expect(markupOf(source!).length, `${slug}/${name}.svelte has no markup`).toBeGreaterThan(0);
	});

	it.each(genericSlugs)(
		"%s renders visible content through the generic path",
		async (slug) => {
			if (PAINT_JSDOM_CANNOT_SEE[slug]) return;
			const { container } = render(DemoRenderer, { slug });
			await waitFor(() => expect(container.querySelector(".animate-spin")).toBeNull(), {
				timeout: 10_000,
			});
			// Not a resolution placeholder or an error state.
			expect(container.querySelector("[data-preview-error]")).toBeNull();
			const raw = container.textContent ?? "";
			for (const key of ["demo.notFound", "demo.noPreview"] as const) {
				expect(raw, `${slug}: shows the "${key}" placeholder`).not.toContain(en[key]);
			}
			// Typed or counted text arrives on a timer, so give the scene a moment.
			await waitFor(
				() =>
					expect(
						hasVisibleContent(container),
						`${slug}: the bare render has no text, no canvas, svg, image or control, ` +
							`and no painted layer. Give it children or defaultProps, or add it to ` +
							`skipDirectRender so an example renders.`
					).toBe(true),
				{ timeout: 3_000 }
			);
		},
		20_000
	);
});
