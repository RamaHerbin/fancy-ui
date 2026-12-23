# Lab catalog

The data behind `/lab`: a curated list of interface work made and published by other people. Each reference credits its author, links to the original and carries our own notes. It is not a list of FancyUI components, and nothing here is presented as ours.

One file per reference in `entries/`, collected by `catalog.ts`. Types and vocabularies live in `types.ts`, filters in `query.ts`, the drawn tile surfaces in `surface.ts`, the publishers' players in `embed.ts`.

## Add a reference

Create one file, `entries/<slug>.ts`. Nothing else to register: the gallery, the detail page, the sitemap and the home page all read the folder.

```ts
import type { Reference } from "../types.js";

const entry: Reference = {
	id: "my-slug", // the bookmark key: never changes once shipped
	slug: "my-slug", // the file name and the URL; not "saved" or "media"
	title: "What the piece is called",
	summary: "One line, in our words.",
	creator: "The author, as they sign",
	handle: "their_handle", // optional, without the @
	sourceUrl: "https://…", // the original post or page
	addedAt: "2026-12-23",
	verifiedAt: "2026-12-23", // when you last opened the link
	status: "published",
	interactionTags: ["drag"], // the first one picks the tile's pattern
	styleTags: ["tactile"],
	approachTags: ["svg"], // how we would build it, not how they did
	tint: "#ff6a45", // the tile's light; pick a colour its neighbours lack
	codeAvailability: "unknown",
	analysis: {
		why: "What to watch, and why it works. Two to four sentences.",
		whenToUse: "Where the pattern earns its place.",
		watch: "Touch, accessibility or motion-cost caveats.",
		clues: ["two to four", "short build ideas"],
	},
	components: [{ slug: "<registry slug>", note: "How ours differs." }], // [] when none is close
};

export default entry;
```

Optional: `curatedRank` (a unique number, lower comes first; without one the reference sorts after the ranked ones, newest first), `collections` (the home page groups), `product`, `sourceFramework` and `implementationFrameworks`.

Then run `pnpm vitest run src/lib/lab src/lib/components/lab`, and add the slug to `src/lib/generated/sitemap-lastmod.json` (`pnpm build:sitemap-lastmod` does it from a full clone).

## Rules

- Credit the author by the name they sign with. The wording is neutral: "by …", "View original".
- Write what you saw, in your own words. Do not state how the original was built, or whether its code is available, unless you checked: `codeAvailability: "unknown"` and no `sourceFramework` are the honest defaults.
- Link a component only when it is genuinely close, and say how it differs.
- Never download, screenshot or host an author's video or image. For a post, the detail page loads the publisher's own player when the visitor presses Play, and requests nothing before that.
- `media` is only for a still we captured ourselves from a project under a permissive licence (MIT, Apache-2.0, BSD, ISC, CC0, CC-BY). Save it to `static/lab/media/<slug>.webp` (720×450, 120 KB at most), fill `license` and `licenseUrl`, and add a row to `static/lab/CREDITS.md`.

## Support another site's player

Add a branch to `embedFor()` in `embed.ts` that turns a source URL into the site's documented embed URL, and teach `readEmbedMessage()` its "ready" message. Without one, a reference still works: its page offers the link to the original.

## Old addresses

The gallery used to live at `/inspiration`. `legacy.ts` maps its URLs to where they went; the route that redirects is `src/routes/inspiration/[...path]/+server.ts`.
