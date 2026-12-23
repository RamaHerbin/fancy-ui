import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { hasComponent } from "$lib/fancy-ui/registry.js";
import { ENTRIES, PUBLISHED, collections, neighbours } from "./catalog.js";
import { embedFor } from "./embed.js";
import { COLLECTIONS } from "./types.js";

const sources = import.meta.glob("./entries/*.ts", {
	query: "?raw",
	import: "default",
	eager: true,
}) as Record<string, string>;

const mediaDir = join(process.cwd(), "static", "lab", "media");
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

describe("lab catalog", () => {
	it("has unique ids and slugs, none of them reserved, and one file per slug", () => {
		const slugs = ENTRIES.map((e) => e.slug);
		expect(new Set(ENTRIES.map((e) => e.id)).size).toBe(ENTRIES.length);
		expect(new Set(slugs).size).toBe(slugs.length);
		for (const reserved of ["saved", "media"]) expect(slugs).not.toContain(reserved);
		for (const slug of slugs) {
			expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
			expect(sources, slug).toHaveProperty([`./entries/${slug}.ts`]);
		}
	});

	it.each(ENTRIES.map((e) => [e.slug, e] as const))(
		"%s credits its author, links to the original and carries our notes",
		(_, entry) => {
			expect(new URL(entry.sourceUrl).protocol).toBe("https:");
			expect(new URL(entry.sourceUrl).hostname).not.toMatch(/fancy-ui|rama\.app/);
			for (const text of [
				entry.title,
				entry.summary,
				entry.creator,
				entry.analysis.why,
				entry.analysis.whenToUse,
				entry.analysis.watch,
			]) {
				expect(text.trim()).not.toBe("");
			}
			expect(entry.analysis.clues.length).toBeGreaterThanOrEqual(2);
			expect(entry.analysis.clues.length).toBeLessThanOrEqual(4);
			expect(entry.interactionTags.length).toBeGreaterThan(0);
			expect(entry.styleTags.length).toBeGreaterThan(0);
			expect(entry.approachTags.length).toBeGreaterThan(0);
			expect(entry.tint).toMatch(/^#[0-9a-f]{6}$/);
			expect(entry.addedAt).toMatch(ISO_DATE);
			expect(entry.verifiedAt >= entry.addedAt).toBe(true);
			expect(entry.handle ?? "").not.toMatch(/^@/);
		}
	);

	it("never states the original's code or framework for a post nobody inspected", () => {
		for (const entry of ENTRIES.filter((e) => embedFor(e.sourceUrl))) {
			expect(entry.codeAvailability, entry.slug).toBe("unknown");
			expect(entry.sourceFramework, entry.slug).toBeUndefined();
		}
	});

	it("has no duplicate tags or clues within an entry (they key {#each} blocks)", () => {
		for (const entry of ENTRIES) {
			for (const list of [
				entry.styleTags,
				entry.interactionTags,
				entry.approachTags,
				entry.analysis.clues,
			]) {
				expect(new Set<string>(list).size, entry.slug).toBe(list.length);
			}
		}
	});

	it("links only to components that exist, and says how each differs", () => {
		for (const entry of ENTRIES) {
			for (const link of entry.components) {
				expect(hasComponent(link.slug), `${entry.slug} → ${link.slug}`).toBe(true);
				expect(link.note.trim(), `${entry.slug} → ${link.slug}`).not.toBe("");
			}
		}
	});

	it("hosts only licensed stills, never one from a post, and no orphan file", () => {
		const used = new Set<string>();
		for (const entry of ENTRIES) {
			if (!entry.media) continue;
			expect(embedFor(entry.sourceUrl), entry.slug).toBeNull();
			expect(entry.media.license).toBeTruthy();
			expect(entry.media.licenseUrl).toMatch(/^https:/);
			const file = entry.media.src.replace("/lab/media/", "");
			expect(existsSync(join(mediaDir, file)), entry.slug).toBe(true);
			used.add(file);
		}
		expect(readdirSync(mediaDir).sort()).toEqual([...used].sort());
	});

	it("keeps ranks unique and walks them with previous / next", () => {
		const ranks = ENTRIES.map((e) => e.curatedRank).filter((rank) => rank !== undefined);
		expect(new Set(ranks).size).toBe(ranks.length);
		const [first, second] = PUBLISHED;
		expect(neighbours(first.slug)).toEqual({ previous: undefined, next: second });
		expect(neighbours(PUBLISHED.at(-1)!.slug).next).toBeUndefined();
		expect(neighbours("nope")).toEqual({});
	});

	it("fills every homepage collection", () => {
		const summaries = collections();
		expect(summaries.map((c) => c.id)).toEqual([...COLLECTIONS]);
		for (const summary of summaries) expect(summary.sample.length, summary.id).toBe(3);
	});
});
