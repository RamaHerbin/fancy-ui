/**
 * `smokedToast()`: callable from anywhere (a submit handler, a promise, code
 * with no component in scope), so the stack is one module-level store shared
 * by whichever `<SmokedToaster>` is mounted. The store itself is the pure one
 * in `smoked-toast-core.ts`; `<SmokedToaster>` reads its list with
 * `useSyncExternalStore`.
 *
 * On the server every call is a no-op that returns `""`: a module-level list
 * on a long-lived server would leak toasts between requests.
 */

import {
	createSmokedToastAnnouncer,
	createSmokedToastStore,
	type SmokedToastOptions,
	type SmokedToastVariant,
} from "./smoked-toast-core.js";

export const smokedToastStore = createSmokedToastStore();

/** What the live regions already read, shared by every toaster (see createSmokedToastAnnouncer). */
export const smokedToastAnnouncer = createSmokedToastAnnouncer();

// Several toasters may be mounted (a page of examples); the stack is shown by
// the one mounted last, so a toast never appears twice.
let toasters: symbol[] = [];
const toasterListeners = new Set<() => void>();

function notifyToasters() {
	for (const fn of [...toasterListeners]) fn();
}

/** `useSyncExternalStore` subscription to the list of mounted toasters. */
export function subscribeSmokedToasters(fn: () => void): () => void {
	toasterListeners.add(fn);
	return () => {
		toasterListeners.delete(fn);
	};
}

/** The toaster that shows the stack right now: the one mounted last, or `null`. */
export function activeSmokedToaster(): symbol | null {
	return toasters[toasters.length - 1] ?? null;
}

/** Registers a mounted toaster; `active` is true while it is the one that shows the stack. */
export function claimSmokedToaster(): {
	readonly token: symbol;
	readonly active: boolean;
	release(): void;
} {
	const token = Symbol("smoked-toaster");
	toasters = [...toasters, token];
	notifyToasters();
	return {
		token,
		get active() {
			return toasters[toasters.length - 1] === token;
		},
		release() {
			toasters = toasters.filter((t) => t !== token);
			notifyToasters();
		},
	};
}

/** A message, or options with an optional `title`. */
export type SmokedToastInput = string | SmokedToastOptions;

function resolve(
	input: SmokedToastInput,
	extra: SmokedToastOptions | undefined,
	variant?: SmokedToastVariant
): SmokedToastOptions {
	const base = typeof input === "string" ? { title: input } : input;
	return variant ? { ...base, ...extra, variant } : { ...base, ...extra };
}

function show(options: SmokedToastOptions): string {
	if (typeof window === "undefined") return "";
	return smokedToastStore.add(options);
}

/** What a settled promise turns its toast into: a message, options, or a function of the result. */
export type SmokedToastOutcome<T> =
	| string
	| SmokedToastOptions
	| ((value: T) => string | SmokedToastOptions);

export interface SmokedToastPromiseMessages<T> {
	loading: string | SmokedToastOptions;
	success: SmokedToastOutcome<T>;
	error: SmokedToastOutcome<unknown>;
}

function outcome<T>(value: T, message: SmokedToastOutcome<T>): SmokedToastOptions {
	const m = typeof message === "function" ? message(value) : message;
	return typeof m === "string" ? { title: m } : m;
}

export interface SmokedToastFunction {
	/** Shows a toast and returns its id. Pass `options.id` to update an existing one. */
	(message: SmokedToastInput, options?: SmokedToastOptions): string;
	success(message: SmokedToastInput, options?: SmokedToastOptions): string;
	error(message: SmokedToastInput, options?: SmokedToastOptions): string;
	info(message: SmokedToastInput, options?: SmokedToastOptions): string;
	/** Stays until it is updated or dismissed. */
	loading(message: SmokedToastInput, options?: SmokedToastOptions): string;
	/**
	 * A loading toast that turns into a success or an error toast when `promise` settles.
	 * Returns the toast id; the promise is passed through untouched.
	 */
	promise<T>(promise: Promise<T>, messages: SmokedToastPromiseMessages<T>): string;
	/** Closes one toast, or all of them without an id. */
	dismiss(id?: string): void;
}

const fn = ((message: SmokedToastInput, options?: SmokedToastOptions) =>
	show(resolve(message, options))) as SmokedToastFunction;

fn.success = (message, options) => show(resolve(message, options, "success"));
fn.error = (message, options) => show(resolve(message, options, "error"));
fn.info = (message, options) => show(resolve(message, options, "info"));
fn.loading = (message, options) => show(resolve(message, options, "loading"));
fn.promise = (promise, messages) => {
	const id = show(resolve(messages.loading, undefined, "loading"));
	if (!id) return id;
	promise.then(
		(value) => {
			// A toast dismissed while it was loading stays dismissed.
			if (!smokedToastStore.items.some((x) => x.id === id)) return;
			smokedToastStore.add({ ...outcome(value, messages.success), variant: "success", id });
		},
		(error: unknown) => {
			if (!smokedToastStore.items.some((x) => x.id === id)) return;
			smokedToastStore.add({ ...outcome(error, messages.error), variant: "error", id });
		}
	);
	return id;
};
fn.dismiss = (id) => smokedToastStore.dismiss(id);

export const smokedToast: SmokedToastFunction = fn;
