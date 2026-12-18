/**
 * The generic Svelte usage snippet of a component page.
 *
 * Most components size themselves, so a bare tag is a complete example. A few
 * are overlays or backgrounds: they are `absolute` (or `h-full w-full`) and
 * fill their nearest positioned parent, so pasted bare they collapse or spill
 * over the page. Those get a wrapper with the parent they need.
 *
 * The set comes from what the project already states about them: the
 * "Rules for generated code" in `llms.ts` (overlay and effect components, every
 * background, the cursor layers), the component READMEs that ask for a
 * `relative` parent, and each root element's own classes.
 */

/** Slugs that fill their parent and need `relative`, an `overflow-hidden` clip and a size. */
export const FULL_PARENT_SLUGS: ReadonlySet<string> = new Set([
	// Overlays on the parent's box.
	"border-beam",
	"glow-border",
	"neon-border",
	"glowing-effect",
	"ripple",
	"meteors",
	// Every component of the backgrounds category.
	"bg-falling-stars",
	"bg-stars",
	"flickering-grid",
	"matrix-rain",
	"mosaic-glow",
	"snowfall",
	"sparkles",
	// Layers that cover a container.
	"fireworks-hdr",
	"interactive-grid-pattern",
	// Cursor layers that fill the container they react in.
	"fluid-cursor",
	"image-trail-cursor",
]);

/** The parent a full-parent component must sit in. */
export const FULL_PARENT_OPEN =
	'<div class="relative h-64 w-full overflow-hidden rounded-xl border">';

export interface UsageSnippetInput {
	slug: string;
	/** Names imported from the package, already joined with ", ". */
	importList: string;
	/** The tag to render. */
	tag: string;
	/** Serialized attributes, without a leading space. */
	attrs?: string;
}

export function usageSnippet({ slug, importList, tag, attrs }: UsageSnippetInput): string {
	const element = `<${tag}${attrs ? ` ${attrs}` : ""} />`;
	const script = `<script lang="ts">
  import { ${importList} } from 'fancy-ui-svelte';
<\/script>`;
	if (!FULL_PARENT_SLUGS.has(slug)) return `${script}\n\n${element}`;
	return `${script}\n\n${FULL_PARENT_OPEN}\n  ${element}\n</div>`;
}
