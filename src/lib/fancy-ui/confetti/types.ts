// The option shapes Confetti and ConfettiButton accept and forward to
// canvas-confetti, declared here rather than imported from it: canvas-confetti
// ships no type declarations of its own, and a published declaration that
// imports from it fails to type-check in a consumer project that does not
// happen to install a separate types package. Same fields and types as that
// library's documented options; confetti-core.ts passes these straight to
// canvas-confetti, so the workspace's type-check fails if they ever drift
// from what it accepts.

/** A custom particle shape, as built by canvas-confetti's `shapeFromPath` or `shapeFromText`. */
export type ConfettiShape =
	| { type: "path"; path: string; matrix: DOMMatrix }
	| { type: "bitmap"; bitmap: ImageBitmap; matrix: DOMMatrix }
	| "square"
	| "circle"
	| "star";

/** Where a burst starts, as fractions of the canvas (0 to 1). */
export interface ConfettiOrigin {
	x?: number | undefined;
	y?: number | undefined;
}

/** Options for one burst. */
export interface ConfettiOptions {
	angle?: number | undefined;
	colors?: string[] | undefined;
	decay?: number | undefined;
	disableForReducedMotion?: boolean | undefined;
	drift?: number | undefined;
	flat?: boolean | undefined;
	gravity?: number | undefined;
	origin?: ConfettiOrigin | undefined;
	particleCount?: number | undefined;
	scalar?: number | undefined;
	shapes?: ConfettiShape[] | undefined;
	spread?: number | undefined;
	startVelocity?: number | undefined;
	ticks?: number | undefined;
	zIndex?: number | undefined;
}

/** Options for the confetti instance, read once when it is created. */
export interface ConfettiGlobalOptions {
	disableForReducedMotion?: boolean | undefined;
	resize?: boolean | undefined;
	useWorker?: boolean | undefined;
}
