/**
 * Per-slug interaction hints for demos that need a nudge to look like
 * themselves once photographed or probed headless. Shared by
 * scripts/build-component-thumbs.mjs (gallery thumbnails) and
 * tests/e2e/preview-health.spec.ts (the preview-health sweep), so both read
 * a demo the same way.
 *
 *   delay  -- ms to wait after mount (entrance animations, streaming text)
 *   hover  -- [x, y] as fractions of the stage; the pointer rests there
 *   sweep  -- drag the pointer across the stage right before the capture
 *   stage  -- which [data-thumb-stage] to capture (0 = hero, 1+ = examples),
 *             for bare effects whose hero preview has nothing to decorate
 *   skip   -- leave the slug to the fallback tile (thumbnails only; the
 *             sweep still probes it)
 *
 * For effects that only exist while they run or once something fires
 * (thumbnails only; the preview-health sweep ignores these):
 *
 *   press    -- names of buttons in the stage to click, in order, right
 *               before the capture
 *   freezeAt -- stop the page clock (`performance.now`) this many ms after
 *               the first frame that follows the last press: an animation
 *               timed on it holds that frame
 *   settle   -- ms to wait after the presses (default 900)
 *   pin      -- selector of a viewport-fixed overlay (a portalled toaster)
 *               to move onto the stage, its bottom edge and centre on the
 *               stage's, so the stage capture shows it
 *
 * @typedef {{ delay?: number, hover?: [number, number], sweep?: boolean, stage?: number, skip?: boolean, press?: string[], freezeAt?: number, settle?: number, pin?: string }} ThumbHint
 */

/** @type {Readonly<Record<string, ThumbHint>>} */
export const THUMB_HINTS = {
	"image-trail-cursor": { sweep: true },
	"smooth-cursor": { hover: [0.5, 0.5] },
	"molten-button": { hover: [0.5, 0.5] },
	"direction-aware-hover": { hover: [0.5, 0.5] },
	"card-spotlight": { hover: [0.4, 0.4] },
	"glare-card": { hover: [0.35, 0.35] },
	// Pointer-driven demos that are empty until the pointer moves over them.
	"displacement-text": { hover: [0.5, 0.5] },
	// Captured with a sweep, the fluid simulation draws nothing headless (no GPU):
	// the frame is just the card, so keep the fallback tile instead.
	"fluid-cursor": { skip: true },
	// Tried hero and example stages with a hover: the rings never rise above the
	// blank-frame threshold in a still capture.
	ripple: { skip: true },
	// Scroll-driven: a still capture of the hero or example stage shows only the
	// first node's caption on an empty rail, so keep the fallback tile instead.
	"story-thread": { skip: true },
	// The sweep only exists while it runs: start it and hold the band mid-cover.
	"smoked-sweep": { press: ["Next page"], freezeAt: 240, settle: 800 },
	// The toaster is empty until a toast fires and sits in the viewport corner:
	// fire two, bring the stack onto the stage and rest the pointer on it so
	// it opens.
	"smoked-toast": {
		press: ["Save draft", "Publish"],
		settle: 1200,
		pin: ".fancy-smoked-toaster",
		hover: [0.5, 0.88],
	},
	"flickering-grid": { stage: 1 },
	"bg-falling-stars": { stage: 1 },
	"border-beam": { stage: 1 },
	"glowing-effect": { stage: 1, hover: [0.4, 0.45] },
	marquee: { stage: 1 },
	"text-generate-effect": { delay: 3000 },
	"number-ticker": { delay: 2500 },
};
