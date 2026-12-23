// @vitest-environment node
import { describe, it, expect } from "vitest";
import { createRawSnippet } from "svelte";
import { render } from "svelte/server";
import SiteHeader from "./SiteHeader.svelte";
import FrameworkSwitch from "./FrameworkSwitch.svelte";
import SectionHeading from "./SectionHeading.svelte";
import SiteFooter from "./SiteFooter.svelte";
import SiteFonts from "./SiteFonts.svelte";

describe("SiteHeader (SSR)", () => {
	it("links the three destinations and Saved", () => {
		const { body } = render(SiteHeader);
		expect(body).toContain('href="/inspiration"');
		expect(body).toContain('href="/docs/components"');
		expect(body).toContain('href="/docs/getting-started/introduction"');
		expect(body).toContain('href="/inspiration/saved"');
		expect(body).toContain('aria-label="Search the docs"');
	});

	it("marks the current section and renders no saved count on the server", () => {
		const { body } = render(SiteHeader, { props: { current: "inspiration" } });
		expect(body).toMatch(/href="\/inspiration" aria-current="page"/);
		expect(body).not.toMatch(/href="\/docs\/components" aria-current/);
		expect(body).not.toContain('class="count');
	});
});

describe("FrameworkSwitch (SSR)", () => {
	it("is a radiogroup of three radios with one checked and one tab stop", () => {
		const { body } = render(FrameworkSwitch, { props: { label: "Framework" } });
		expect(body).toContain('role="radiogroup"');
		expect(body).toContain('aria-label="Framework"');
		expect(body.match(/role="radio"/g)).toHaveLength(3);
		expect(body.match(/aria-checked="true"/g)).toHaveLength(1);
		expect(body.match(/tabindex="0"/g)).toHaveLength(1);
		expect(body).toMatch(/aria-checked="true"[^>]*>Svelte</);
	});
});

describe("SectionHeading (SSR)", () => {
	it("renders the index, title and optional link", () => {
		const { body } = render(SectionHeading, {
			props: { index: "01", title: "Previews", href: "/inspiration" },
		});
		expect(body).toMatch(/<h2[^>]*>.*01.*Previews/s);
		expect(body).toContain('href="/inspiration"');
	});
});

describe("SiteFooter (SSR)", () => {
	it("links only community channels the repository actually runs", () => {
		const { body } = render(SiteFooter);
		expect(body).toContain("/issues");
		expect(body).toContain("CONTRIBUTING.md");
		expect(body).not.toContain("/discussions");
		expect(body).not.toContain(">Discussions<");
	});

	const figure = createRawSnippet(() => ({ render: () => "<i>closing figure</i>" }));
	it.each([
		["alone", undefined],
		["with a closing figure", figure],
	])("keeps every link, the install block and the legal line %s", (_name, children) => {
		const { body } = render(SiteFooter, { props: { children } });
		const links = [
			...body.matchAll(/<a href="([^"]+)"[^>]*>[^<]*(?:<!--[^>]*>)*<span[^>]*>([^<]+)</g),
		].map(([, href, label]) => [label, href]);
		expect(links.map(([label]) => label)).toEqual([
			"Getting Started",
			"Components",
			"Inspiration",
			"Theming",
			"Installation",
			"Theme Generator",
			"React package",
			"Vue package",
			"llms.txt",
			"Changelog",
			"Contribute",
			"Issues",
		]);
		for (const [, href] of links) expect(href).toMatch(/^(\/|https:\/\/)/);
		for (const title of ["Docs", "Resources", "Community"]) {
			expect(body).toMatch(new RegExp(`<nav aria-label="${title}"`));
		}
		expect(body.match(/pnpm add fancy-ui-/g)).toHaveLength(3);
		expect(body).toContain('aria-label="Install for"');
		expect(body).toContain("MIT License");
		expect(body).toContain(`© ${new Date().getFullYear()} FancyUI`);
		expect(body.includes("closing figure")).toBe(!!children);
		// The light is decoration, and its HDR canvas never comes from the server.
		expect(body).not.toContain("<canvas");
	});
});

describe("SiteFonts (SSR)", () => {
	it("preloads the sans face only by default", () => {
		const { head } = render(SiteFonts);
		expect(head).toContain('href="/fonts/Geist-Variable.woff2"');
		expect(head).not.toContain("InstrumentSerif-Italic.woff2");
	});

	it("preloads the italic serif when asked", () => {
		const { head } = render(SiteFonts, { props: { serif: true } });
		expect(head).toContain('href="/fonts/Geist-Variable.woff2"');
		expect(head).toContain('href="/fonts/InstrumentSerif-Italic.woff2"');
	});
});
