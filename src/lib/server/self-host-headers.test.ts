import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { headersFor, loadHeaderRules } from "../../../server/headers.mjs";

/**
 * The self-hosted server reads its response headers from vercel.json. These
 * cases pin the paths each rule is meant to cover, so a pattern the converter
 * cannot express fails here and not silently in production.
 */
const rules = loadHeaderRules(resolve(process.cwd(), "vercel.json"));
const keys = (pathname: string): Record<string, string> =>
	Object.fromEntries(headersFor(rules, pathname));

describe("self-hosted response headers", () => {
	it.each([
		"/llms.txt",
		"/llms-full.txt",
		"/registry.json",
		"/r/registry.json",
		"/r/button.json",
		"/r/svelte/button.json",
		"/r/vue/registry.json",
		"/docs/components/button.md",
		"/docs/components/react/button.md",
	])("marks %s as noindex", (pathname) => {
		expect(keys(pathname)["X-Robots-Tag"]).toBe("noindex");
	});

	it("caches fonts as immutable", () => {
		expect(keys("/fonts/Geist-Variable.woff2")["Cache-Control"]).toBe(
			"public, max-age=31536000, immutable"
		);
	});

	// The four baseline headers apply to every path: a prerendered page, a
	// server-rendered route, a built asset and a plain static file alike.
	it.each([
		"/",
		"/docs/components/button",
		"/docs/components/react/button",
		"/builder",
		"/api/builder/projects",
		"/_app/immutable/chunks/app.AbC123.js",
		"/fonts/Geist-Variable.woff2",
		"/llms.txt",
		"/sitemap.xml",
		"/favicon.svg",
	])("sends the four baseline security headers on %s", (pathname) => {
		const headers = keys(pathname);
		expect(headers["Strict-Transport-Security"]).toBe("max-age=31536000; includeSubDomains");
		expect(headers["X-Content-Type-Options"]).toBe("nosniff");
		expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
		// Only framing is restricted here. A full script/style policy is a
		// separate change: this one must not grow it by accident.
		expect(headers["Content-Security-Policy"]).toBe("frame-ancestors 'self'");
	});

	it("does not preload HSTS", () => {
		expect(keys("/")["Strict-Transport-Security"]).not.toMatch(/preload/i);
	});

	it.each(["/", "/docs/components/button", "/sitemap.xml", "/llmsxtxt", "/rx/button.json"])(
		"sets nothing beyond the baseline on %s",
		(pathname) => {
			expect(
				headersFor(rules, pathname)
					.map(([key]) => key)
					.sort()
			).toEqual([
				"Content-Security-Policy",
				"Referrer-Policy",
				"Strict-Transport-Security",
				"X-Content-Type-Options",
			]);
		}
	);
});
