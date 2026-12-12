/**
 * Pure store and stack geometry for SmokedToast.
 *
 * No DOM and no framework: the store is a plain object with a subscribe
 * function (each tree wraps it in its own reactivity), and the stack maths
 * takes measured heights and returns where each toast sits. Timers use the
 * global `setTimeout` / `Date.now`, nothing else. Byte-identical in the three
 * framework trees.
 */

// ---- store ----------------------------------------------------------------------

export type SmokedToastVariant = "default" | "success" | "error" | "info" | "loading";

export interface SmokedToastAction {
	/** Label of the action button, e.g. "Undo". */
	label: string;
	/** Called on activation. It does not close the toast; call `dismiss` from it to do so. */
	onClick: () => void;
}

/**
 * Why a toast closed:
 * - `"timeout"`: its unpaused time on screen ran out.
 * - `"dismiss"`: the close button, Escape, or a `dismiss` call.
 * - `"swipe"`: swiped away.
 * - `"action"`: its action button was pressed (it stays until dismissed).
 * - `"evicted"`: pushed out by a newer toast once the stack was full.
 */
export type SmokedToastCloseReason = "timeout" | "dismiss" | "swipe" | "action" | "evicted";

export interface SmokedToastOptions {
	/** Pass an existing toast's id to update it in place instead of adding one. */
	id?: string;
	/** Primary line. */
	title?: string;
	/** Secondary line. */
	description?: string;
	/** Icon, glow hue and live region politeness (`error` is assertive). Default `"default"`. */
	variant?: SmokedToastVariant;
	/**
	 * Milliseconds on screen. `Infinity` keeps it until dismissed. Default: the toaster's
	 * `duration`, except `loading`, which stays until it is updated or dismissed.
	 */
	duration?: number;
	/** One optional action button. */
	action?: SmokedToastAction;
	/** Called once, with the reason the toast closed. */
	onClose?: (reason: SmokedToastCloseReason) => void;
}

export interface SmokedToastItem {
	readonly id: string;
	readonly title: string;
	readonly description?: string;
	readonly variant: SmokedToastVariant;
	/** Resolved duration, ms (`Infinity`: until dismissed). */
	readonly duration: number;
	readonly action?: SmokedToastAction;
	readonly onClose?: (reason: SmokedToastCloseReason) => void;
	/** Bumped on every update, so a renderer can tell a changed toast from a new one. */
	readonly version: number;
}

export interface SmokedToastConfig {
	/** Default duration, ms. */
	duration: number;
	/** Toasts kept at once; adding past it evicts the oldest. */
	max: number;
}

export interface SmokedToastStore {
	/** Oldest first. */
	readonly items: readonly SmokedToastItem[];
	readonly config: Readonly<SmokedToastConfig>;
	/** Calls `fn` after every change, with the new list. Returns the unsubscribe function. */
	subscribe(fn: (items: readonly SmokedToastItem[]) => void): () => void;
	/** Adds a toast, or updates the one with `options.id`. Returns its id. */
	add(options: SmokedToastOptions): string;
	/** Closes one toast, or every toast without an id. */
	dismiss(id?: string, reason?: SmokedToastCloseReason): void;
	/** Settles a toast as `"action"` (fires `onClose` once) without closing it. */
	settleAction(id: string): void;
	/** Freezes every countdown (hover, focus, hidden tab). Idempotent. */
	pause(): void;
	/** Continues every countdown from where it stopped. Idempotent. */
	resume(): void;
	readonly paused: boolean;
	configure(config: Partial<SmokedToastConfig>): void;
	/** Stops every live timer, keeping the time each toast has left (a toaster unmounts). */
	suspend(): void;
}

export const SMOKED_TOAST_DEFAULT_DURATION = 5000;
export const SMOKED_TOAST_DEFAULT_MAX = 3;
/** Most toasts one toaster keeps: the glass view holds 8 shapes, and leaving toasts need room. */
export const SMOKED_TOAST_MAX_LIMIT = 5;

interface Timer {
	handle: ReturnType<typeof setTimeout> | undefined;
	/** Time left, ms, while not counting down. */
	left: number;
	/** Epoch ms it runs out, while counting down. */
	deadline: number;
}

function clampMax(max: number): number {
	return Number.isFinite(max)
		? Math.min(Math.max(Math.round(max), 1), SMOKED_TOAST_MAX_LIMIT)
		: SMOKED_TOAST_DEFAULT_MAX;
}

function cleanDuration(value: number | undefined): number | undefined {
	if (value === undefined || Number.isNaN(value)) return undefined;
	return Math.max(value, 0);
}

export function createSmokedToastStore(initial: Partial<SmokedToastConfig> = {}): SmokedToastStore {
	let items: SmokedToastItem[] = [];
	const listeners = new Set<(items: readonly SmokedToastItem[]) => void>();
	const timers = new Map<string, Timer>();
	const settled = new Set<string>();
	const config: SmokedToastConfig = {
		duration: cleanDuration(initial.duration) ?? SMOKED_TOAST_DEFAULT_DURATION,
		max: clampMax(initial.max ?? SMOKED_TOAST_DEFAULT_MAX),
	};
	let paused = false;
	let suspended = false;
	let seq = 0;

	const emit = () => {
		for (const fn of [...listeners]) fn(items);
	};

	const fire = (item: SmokedToastItem, reason: SmokedToastCloseReason) => {
		if (settled.delete(item.id)) return;
		try {
			item.onClose?.(reason);
		} catch (error) {
			queueMicrotask(() => {
				throw error;
			});
		}
	};

	const stopTimer = (id: string) => {
		const t = timers.get(id);
		if (!t || t.handle === undefined) return;
		clearTimeout(t.handle);
		t.handle = undefined;
		t.left = Math.max(0, t.deadline - Date.now());
	};

	const runTimer = (id: string) => {
		const t = timers.get(id);
		if (!t || t.handle !== undefined || paused || suspended) return;
		t.deadline = Date.now() + t.left;
		t.handle = setTimeout(() => remove(id, "timeout"), t.left);
	};

	const setTimer = (id: string, duration: number) => {
		const old = timers.get(id);
		if (old?.handle !== undefined) clearTimeout(old.handle);
		timers.delete(id);
		if (!Number.isFinite(duration)) return;
		timers.set(id, { handle: undefined, left: duration, deadline: 0 });
		runTimer(id);
	};

	const dropTimer = (id: string) => {
		const t = timers.get(id);
		if (t?.handle !== undefined) clearTimeout(t.handle);
		timers.delete(id);
	};

	function remove(id: string, reason: SmokedToastCloseReason) {
		const item = items.find((x) => x.id === id);
		if (!item) return;
		items = items.filter((x) => x.id !== id);
		dropTimer(id);
		emit();
		fire(item, reason);
	}

	const evict = () => {
		const out: SmokedToastItem[] = [];
		while (items.length > config.max) out.push(items.shift()!);
		for (const item of out) dropTimer(item.id);
		return out;
	};

	return {
		get items() {
			return items;
		},
		get config() {
			return config;
		},
		get paused() {
			return paused;
		},
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
		add(options) {
			const existing = options.id ? items.find((x) => x.id === options.id) : undefined;
			if (existing) {
				const variant = options.variant ?? existing.variant;
				const explicit = cleanDuration(options.duration);
				const duration =
					explicit ??
					(options.variant && options.variant !== existing.variant
						? variant === "loading"
							? Infinity
							: config.duration
						: existing.duration);
				const next: SmokedToastItem = {
					...existing,
					title: options.title ?? existing.title,
					description: "description" in options ? options.description : existing.description,
					variant,
					duration,
					action: "action" in options ? options.action : existing.action,
					onClose: options.onClose ?? existing.onClose,
					version: existing.version + 1,
				};
				items = items.map((x) => (x.id === existing.id ? next : x));
				// An update restarts the clock: the new message gets its full time.
				setTimer(next.id, duration);
				emit();
				return next.id;
			}
			seq += 1;
			const id = options.id || `smoked-toast-${seq}`;
			const variant = options.variant ?? "default";
			const duration =
				cleanDuration(options.duration) ?? (variant === "loading" ? Infinity : config.duration);
			const item: SmokedToastItem = {
				id,
				title: options.title ?? "",
				description: options.description,
				variant,
				duration,
				action: options.action,
				onClose: options.onClose,
				version: 0,
			};
			items = [...items, item];
			const evicted = evict();
			setTimer(id, duration);
			emit();
			for (const e of evicted) fire(e, "evicted");
			return id;
		},
		dismiss(id, reason = "dismiss") {
			if (id === undefined) {
				for (const item of [...items]) remove(item.id, reason);
				return;
			}
			remove(id, reason);
		},
		settleAction(id) {
			const item = items.find((x) => x.id === id);
			if (!item || settled.has(id)) return;
			try {
				item.onClose?.("action");
			} catch (error) {
				queueMicrotask(() => {
					throw error;
				});
			}
			settled.add(id);
		},
		pause() {
			if (paused) return;
			paused = true;
			for (const id of timers.keys()) stopTimer(id);
		},
		resume() {
			if (!paused) return;
			paused = false;
			for (const id of timers.keys()) runTimer(id);
		},
		configure(next) {
			const d = cleanDuration(next.duration);
			if (d !== undefined) config.duration = d;
			if (next.max !== undefined) config.max = clampMax(next.max);
			suspended = false;
			for (const id of timers.keys()) runTimer(id);
			const evicted = evict();
			if (evicted.length) {
				emit();
				for (const e of evicted) fire(e, "evicted");
			}
		},
		suspend() {
			suspended = true;
			for (const id of timers.keys()) stopTimer(id);
		},
	};
}

// ---- stack geometry ----------------------------------------------------------------

export type SmokedToastPosition =
	| "top-left"
	| "top-center"
	| "top-right"
	| "bottom-left"
	| "bottom-center"
	| "bottom-right";

/** Space between expanded toasts, CSS px. */
export const SMOKED_TOAST_GAP = 10;
/** How far each older toast peeks past the one in front while collapsed, CSS px. */
export const SMOKED_TOAST_PEEK = 11;
/** Scale lost per step back in the collapsed stack. */
export const SMOKED_TOAST_SCALE_STEP = 0.05;
/** Older toasts that still peek out while collapsed; the rest hide behind them. */
export const SMOKED_TOAST_PEEKING = 2;
/** Distance from the viewport edge to the stack, CSS px. */
export const SMOKED_TOAST_INSET = 16;
/** Toast layout spring: frequency (Hz) and damping ratio (a soft arrival with a small overshoot). */
export const SMOKED_TOAST_FREQUENCY = 2.6;
export const SMOKED_TOAST_DAMPING = 0.74;
/** A swipe past this distance (CSS px) or faster than this (px/ms) dismisses. */
export const SMOKED_TOAST_SWIPE_DISTANCE = 64;
export const SMOKED_TOAST_SWIPE_VELOCITY = 0.45;
/** Pull toward a side that does not dismiss, as a share of the pointer travel. */
export const SMOKED_TOAST_SWIPE_RESIST = 0.18;
/** The arrival light: delay between one toast and the next one back, ms … */
export const SMOKED_TOAST_RIPPLE_STEP = 70;
/** … and how long each one holds it, ms. */
export const SMOKED_TOAST_RIPPLE_HOLD = 200;

/** Where one toast sits in the toaster, host-local CSS px. */
export interface SmokedToastSlot {
	/** Top edge of the toast box, before its scale (the box scales from its top centre). */
	y: number;
	/** Height of the box before its scale; a collapsed older toast takes the front one's. */
	height: number;
	scale: number;
	/** Opacity of the content (the glass itself always shows). */
	opacity: number;
	/** 0 for the newest, 1 for the one behind it, and so on. */
	depth: number;
}

export interface SmokedToastStackOptions {
	expanded: boolean;
	position: SmokedToastPosition;
	/** Height of the toaster box, CSS px. */
	hostHeight: number;
	gap?: number;
	peek?: number;
	inset?: number;
}

export function smokedToastFromBottom(position: SmokedToastPosition): boolean {
	return position.startsWith("bottom");
}

/**
 * The slot of each toast. `heights` are natural heights, newest first; the
 * result is in the same order. Collapsed, the newest sits at the edge and the
 * older ones step back behind it (smaller, peeking out on the far side);
 * expanded, they stand in a column with a gap.
 */
export function smokedToastStack(
	heights: readonly number[],
	options: SmokedToastStackOptions
): SmokedToastSlot[] {
	const gap = options.gap ?? SMOKED_TOAST_GAP;
	const peek = options.peek ?? SMOKED_TOAST_PEEK;
	const inset = options.inset ?? SMOKED_TOAST_INSET;
	const bottom = smokedToastFromBottom(options.position);
	const H = options.hostHeight;
	const front = Math.max(heights[0] ?? 0, 0);
	let run = 0;
	return heights.map((raw, k) => {
		const h = Math.max(raw, 0);
		if (options.expanded) {
			const y = bottom ? H - inset - run - h : inset + run;
			run += h + gap;
			return { y, height: h, scale: 1, opacity: 1, depth: k };
		}
		const step = Math.min(k, SMOKED_TOAST_PEEKING);
		const scale = 1 - step * SMOKED_TOAST_SCALE_STEP;
		const height = k === 0 ? h : front;
		// The far edge of an older toast sits `peek` px per step past the front one's.
		const y = bottom
			? H - inset - front - step * peek
			: inset + front + step * peek - height * scale;
		return { y, height, scale, opacity: k === 0 ? 1 : 0, depth: k };
	});
}

/** The slot a new toast springs in from: just past the edge it is anchored to. */
export function smokedToastEnterSlot(
	slot: SmokedToastSlot,
	position: SmokedToastPosition,
	hostHeight: number
): SmokedToastSlot {
	const y = smokedToastFromBottom(position) ? hostHeight : -slot.height;
	return { ...slot, y, opacity: 0 };
}

/** The glass box of a slot, host-local CSS px, for a toast `width` wide at `x`. */
export function smokedToastBox(
	slot: SmokedToastSlot,
	x: number,
	width: number
): { x: number; y: number; width: number; height: number } {
	const w = width * slot.scale;
	return { x: x + (width - w) / 2, y: slot.y, width: w, height: slot.height * slot.scale };
}

/** The box the stack covers while expanded, host-local: the hover area that keeps it open. */
export function smokedToastExtent(
	slots: readonly SmokedToastSlot[]
): { top: number; bottom: number } | null {
	if (!slots.length) return null;
	let top = Infinity;
	let bottom = -Infinity;
	for (const s of slots) {
		top = Math.min(top, s.y);
		bottom = Math.max(bottom, s.y + s.height * s.scale);
	}
	return { top, bottom };
}

/** Which way a swipe dismisses: 1 right, -1 left, 0 either (a centred stack). */
export function smokedToastSwipeSide(position: SmokedToastPosition, rtl = false): -1 | 0 | 1 {
	if (position.endsWith("center")) return 0;
	const right = position.endsWith("right");
	return (right !== rtl ? 1 : -1) as -1 | 1;
}

/** Where the toast follows the pointer: freely toward a dismissing side, resisted otherwise. */
export function smokedToastDrag(dx: number, side: -1 | 0 | 1): number {
	if (!Number.isFinite(dx)) return 0;
	if (side === 0 || Math.sign(dx) === side) return dx;
	return dx * SMOKED_TOAST_SWIPE_RESIST;
}

/** Whether a released swipe dismisses: far enough or fast enough toward a dismissing side. */
export function smokedToastSwipeDismisses(dx: number, velocity: number, side: -1 | 0 | 1): boolean {
	if (!Number.isFinite(dx) || dx === 0) return false;
	const dir = Math.sign(dx);
	if (side !== 0 && dir !== side) return false;
	const v = Number.isFinite(velocity) ? velocity : 0;
	return (
		Math.abs(dx) >= SMOKED_TOAST_SWIPE_DISTANCE ||
		(Math.sign(v) === dir && Math.abs(v) >= SMOKED_TOAST_SWIPE_VELOCITY)
	);
}

/**
 * The arrival light: the newest toast lights first, then each older one in
 * turn at its edge nearest the newcomer. Returns `{ depth, delay }` per toast,
 * newest first.
 */
export function smokedToastRipple(
	count: number,
	step = SMOKED_TOAST_RIPPLE_STEP
): { depth: number; delay: number }[] {
	return Array.from({ length: Math.max(count, 0) }, (_, depth) => ({ depth, delay: depth * step }));
}

/** Text a live region reads for a toast. */
export function smokedToastAnnouncement(
	item: Pick<SmokedToastItem, "title" | "description">
): string {
	return item.description ? `${item.title}. ${item.description}` : item.title;
}

/** Picks out the toasts a live region has not read yet. */
export interface SmokedToastAnnouncer {
	/**
	 * Returns the toasts of `items` (the whole live list) whose current version
	 * was not announced yet, marks them announced, and forgets toasts that left.
	 */
	fresh(items: readonly SmokedToastItem[]): SmokedToastItem[];
}

/**
 * One announcer sits next to the store, so a toaster that takes over (after a
 * remount, or when the toaster mounted last goes away) does not read again
 * what another toaster already read.
 */
export function createSmokedToastAnnouncer(): SmokedToastAnnouncer {
	const key = (item: SmokedToastItem) => `${item.id}:${item.version}`;
	let seen = new Set<string>();
	return {
		fresh(items) {
			const out = items.filter((item) => !seen.has(key(item)));
			seen = new Set(items.map(key));
			return out;
		},
	};
}
