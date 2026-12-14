import { afterEach, describe, it, expect, vi } from "vitest";
import { focusTrap } from "./focus-trap";

function pressTab(options: { shiftKey?: boolean } = {}) {
	const event = new KeyboardEvent("keydown", {
		key: "Tab",
		shiftKey: options.shiftKey ?? false,
		bubbles: true,
		cancelable: true,
	});
	document.activeElement?.dispatchEvent(event);
	return event;
}

describe("focusTrap", () => {
	let container: HTMLElement;

	afterEach(() => {
		container?.remove();
		document.body.innerHTML = "";
	});

	function setup(innerHtml: string) {
		container = document.createElement("div");
		container.innerHTML = innerHtml;
		document.body.appendChild(container);
		const trapNode = container.querySelector<HTMLElement>("#trap")!;
		return trapNode;
	}

	it("focuses the first focusable element by default", () => {
		const trapNode = setup(`
			<div id="trap">
				<button id="a">A</button>
				<button id="b">B</button>
			</div>
		`);
		focusTrap(trapNode);
		expect(document.activeElement?.id).toBe("a");
	});

	it("focuses the given initialFocus element", () => {
		const trapNode = setup(`
			<div id="trap">
				<button id="a">A</button>
				<button id="b">B</button>
			</div>
		`);
		const b = trapNode.querySelector<HTMLElement>("#b")!;
		focusTrap(trapNode, { initialFocus: b });
		expect(document.activeElement?.id).toBe("b");
	});

	it("cycles forward from the last focusable element back to the first on Tab", () => {
		const trapNode = setup(`
			<div id="trap">
				<button id="a">A</button>
				<button id="b">B</button>
				<button id="c">C</button>
			</div>
		`);
		focusTrap(trapNode);
		trapNode.querySelector<HTMLElement>("#c")!.focus();

		const event = pressTab();

		expect(document.activeElement?.id).toBe("a");
		expect(event.defaultPrevented).toBe(true);
	});

	it("cycles backward from the first focusable element to the last on Shift+Tab", () => {
		const trapNode = setup(`
			<div id="trap">
				<button id="a">A</button>
				<button id="b">B</button>
				<button id="c">C</button>
			</div>
		`);
		focusTrap(trapNode);

		const event = pressTab({ shiftKey: true });

		expect(document.activeElement?.id).toBe("c");
		expect(event.defaultPrevented).toBe(true);
	});

	it("does not interfere with Tab between elements in the middle", () => {
		const trapNode = setup(`
			<div id="trap">
				<button id="a">A</button>
				<button id="b">B</button>
				<button id="c">C</button>
			</div>
		`);
		focusTrap(trapNode);
		trapNode.querySelector<HTMLElement>("#b")!.focus();

		const event = pressTab();

		// jsdom does not implement native Tab traversal; the action only
		// intervenes at the boundaries, leaving mid-cycle Tabs untouched.
		expect(event.defaultPrevented).toBe(false);
	});

	it("ignores tabindex=-1 elements when cycling", () => {
		const trapNode = setup(`
			<div id="trap">
				<button id="a">A</button>
				<button id="b">B</button>
				<div id="ghost" tabindex="-1"></div>
			</div>
		`);
		focusTrap(trapNode);

		// Shift+Tab from the first focusable should skip the tabindex=-1
		// ghost element and land on the last real focusable ("b").
		pressTab({ shiftKey: true });

		expect(document.activeElement?.id).toBe("b");
	});

	it("ignores native controls removed from the tab order when finding the boundaries", () => {
		const trapNode = setup(`
			<div id="trap">
				<button id="a">A</button>
				<input id="b" />
				<button id="skip-button" tabindex="-1">skip</button>
				<a id="skip-link" href="#x" tabindex="-1">skip</a>
				<input id="skip-input" tabindex="-1" />
				<select id="skip-select" tabindex="-1"></select>
				<textarea id="skip-textarea" tabindex="-1"></textarea>
			</div>
		`);
		focusTrap(trapNode);

		// "b" is the last tabbable control: the browser would skip every
		// tabindex=-1 control after it and leave the trap, so Tab from "b"
		// must be intercepted and wrap to "a".
		document.getElementById("b")!.focus();
		const forward = pressTab();
		expect(forward.defaultPrevented).toBe(true);
		expect(document.activeElement?.id).toBe("a");

		// And Shift+Tab from "a" wraps to "b", not to a skipped control.
		pressTab({ shiftKey: true });
		expect(document.activeElement?.id).toBe("b");
	});

	it("does not pick a tabindex=-1 native control as the default initial focus", () => {
		const trapNode = setup(`
			<div id="trap">
				<button id="skip" tabindex="-1">skip</button>
				<button id="a">A</button>
			</div>
		`);
		focusTrap(trapNode);

		expect(document.activeElement?.id).toBe("a");
	});

	it("restores focus to the previously active element on destroy by default", () => {
		const outside = document.createElement("button");
		outside.id = "outside";
		document.body.appendChild(outside);
		outside.focus();

		const trapNode = setup(`
			<div id="trap">
				<button id="a">A</button>
			</div>
		`);
		const trap = focusTrap(trapNode);
		expect(document.activeElement?.id).toBe("a");

		trap?.destroy?.();
		expect(document.activeElement?.id).toBe("outside");

		outside.remove();
	});

	it("does not restore focus on destroy when returnFocus is false", () => {
		const outside = document.createElement("button");
		outside.id = "outside";
		document.body.appendChild(outside);
		outside.focus();

		const trapNode = setup(`
			<div id="trap">
				<button id="a">A</button>
			</div>
		`);
		const trap = focusTrap(trapNode, { returnFocus: false });
		trapNode.querySelector<HTMLElement>("#a")!.focus();

		trap?.destroy?.();
		expect(document.activeElement?.id).toBe("a");

		outside.remove();
	});

	// The element `previouslyFocused` closed over is a raw reference, not a
	// live query — if it leaves the document while the trap is still active
	// (a toolbar re-render, a list row disappearing, a trigger inside a
	// reordering `{#each}`), `.focus()` on it is the same silent no-op any
	// detached node produces. These three pin the fallback chain that exists
	// specifically to catch that.
	it("falls back to fallbackFocus() when the previously-focused element has left the document", () => {
		const outside = document.createElement("button");
		outside.id = "outside";
		document.body.appendChild(outside);
		outside.focus();

		const fallback = document.createElement("button");
		fallback.id = "fallback";
		document.body.appendChild(fallback);

		const trapNode = setup(`
			<div id="trap">
				<button id="a">A</button>
			</div>
		`);
		const trap = focusTrap(trapNode, { fallbackFocus: () => fallback });

		outside.remove(); // the element focus would otherwise return to

		trap?.destroy?.();
		expect(document.activeElement?.id).toBe("fallback");

		fallback.remove();
	});

	it("falls back to document.body when neither the previously-focused element nor fallbackFocus() is connected", () => {
		const outside = document.createElement("button");
		outside.id = "outside";
		document.body.appendChild(outside);
		outside.focus();

		const danglingFallback = document.createElement("button"); // never appended
		const trapNode = setup(`
			<div id="trap">
				<button id="a">A</button>
			</div>
		`);
		const trap = focusTrap(trapNode, { fallbackFocus: () => danglingFallback });

		outside.remove();

		trap?.destroy?.();
		expect(document.activeElement).toBe(document.body);
	});

	it("never calls fallbackFocus() while the previously-focused element is still connected", () => {
		const outside = document.createElement("button");
		outside.id = "outside";
		document.body.appendChild(outside);
		outside.focus();

		let fallbackCalled = false;
		const trapNode = setup(`
			<div id="trap">
				<button id="a">A</button>
			</div>
		`);
		const trap = focusTrap(trapNode, {
			fallbackFocus: () => {
				fallbackCalled = true;
				return null;
			},
		});

		trap?.destroy?.();
		expect(document.activeElement?.id).toBe("outside");
		expect(fallbackCalled).toBe(false);

		outside.remove();
	});
});

describe("focusTrap — radio groups are one Tab stop", () => {
	afterEach(() => {
		document.body.innerHTML = "";
	});

	function setup(checked: "first" | "second" | "none") {
		const root = document.createElement("div");
		root.innerHTML = `
			<div id="trap">
				<button id="close">Close</button>
				<input type="radio" name="sort" id="r1" ${checked === "first" ? "checked" : ""} />
				<input type="radio" name="sort" id="r2" ${checked === "second" ? "checked" : ""} />
			</div>
		`;
		document.body.appendChild(root);
		return root.querySelector<HTMLElement>("#trap")!;
	}

	// The browser treats a named radio group as ONE Tab stop: Tab from the
	// checked radio leaves the group — and the panel — in a single step, so
	// the trap has to see the group as its boundary, not the last radio.
	it("wraps Tab from the checked radio when the group is the last stop", () => {
		const trap = focusTrap(setup("first"));
		document.getElementById("r1")!.focus();

		const event = pressTab();

		expect(event.defaultPrevented).toBe(true);
		expect(document.activeElement?.id).toBe("close");
		trap?.destroy?.();
	});

	it("treats any radio of the last group as the boundary when none is checked", () => {
		const trap = focusTrap(setup("none"));
		document.getElementById("r2")!.focus();

		const event = pressTab();

		expect(event.defaultPrevented).toBe(true);
		expect(document.activeElement?.id).toBe("close");
		trap?.destroy?.();
	});

	it("Shift+Tab from the first stop lands on the group's checked radio", () => {
		const trap = focusTrap(setup("second"));
		expect(document.activeElement?.id).toBe("close");

		const event = pressTab({ shiftKey: true });

		expect(event.defaultPrevented).toBe(true);
		expect(document.activeElement?.id).toBe("r2");
		trap?.destroy?.();
	});

	// Shift+Tab into a group with nothing checked lands on its LAST radio in
	// the browser, so a backwards wrap onto that group has to as well.
	it("Shift+Tab wrapping onto an unchecked group lands on its last radio", () => {
		const trap = focusTrap(setup("none"));
		expect(document.activeElement?.id).toBe("close");

		const event = pressTab({ shiftKey: true });

		expect(event.defaultPrevented).toBe(true);
		expect(document.activeElement?.id).toBe("r2");
		trap?.destroy?.();
	});
});

describe("focusTrap — visibility and empty containers", () => {
	let container: HTMLElement;

	afterEach(() => {
		container?.remove();
		document.body.innerHTML = "";
	});

	function setup(innerHtml: string) {
		container = document.createElement("div");
		container.innerHTML = innerHtml;
		document.body.appendChild(container);
		return container.querySelector<HTMLElement>("#trap")!;
	}

	it("skips hidden elements when picking the initial focus", () => {
		const trapNode = setup(`
			<div id="trap">
				<button id="ghost" style="display: none">Ghost</button>
				<button id="real">Real</button>
			</div>
		`);
		const action = focusTrap(trapNode, {});
		expect(document.activeElement?.id).toBe("real");
		action?.destroy?.();
	});

	it("falls back to focusing the container when there are no focusable descendants", () => {
		const trapNode = setup(`<div id="trap"><p>Loading…</p></div>`);
		const action = focusTrap(trapNode, {});
		expect(document.activeElement).toBe(trapNode);
		expect(trapNode.getAttribute("tabindex")).toBe("-1");
		action?.destroy?.();
	});

	/*
	 * `display` does not inherit, so a control inside a `display: none`
	 * wrapper computes its own `display` as `inline-block` and looks visible
	 * in isolation — while the whole subtree is absent from the layout tree
	 * and `.focus()` on it does nothing at all. A trap that believed it
	 * focusable "focused" a control that never took focus, leaving focus
	 * wherever it already was: outside the modal.
	 */
	it("skips a control hidden by a display:none ANCESTOR when picking the initial focus", () => {
		const trapNode = setup(`
			<div id="trap">
				<div id="collapsed" style="display: none">
					<button id="ghost">Ghost</button>
				</div>
				<button id="real">Real</button>
			</div>
		`);
		const action = focusTrap(trapNode, {});
		expect(document.activeElement?.id).toBe("real");
		action?.destroy?.();
	});

	it("contains focus on the container when every control sits under a hidden ancestor", () => {
		const outside = document.createElement("button");
		outside.id = "outside";
		document.body.appendChild(outside);
		outside.focus();

		const trapNode = setup(`
			<div id="trap">
				<div style="display: none">
					<button id="ghost">Ghost</button>
					<button id="ghost2">Ghost 2</button>
				</div>
			</div>
		`);
		const action = focusTrap(trapNode, {});

		// Not left on the trigger behind the modal, which is what happened
		// while the ghosts counted as focusable.
		expect(document.activeElement).toBe(trapNode);
		expect(trapNode.getAttribute("tabindex")).toBe("-1");

		action?.destroy?.();
		outside.remove();
	});

	it("keeps Tab inside the trap, ignoring controls under a hidden ancestor", () => {
		// The ghost sits FIRST in DOM order on purpose: it is the element the
		// forward wrap lands on while it still counts as focusable.
		const trapNode = setup(`
			<div id="trap">
				<div style="display: none"><button id="ghost">Ghost</button></div>
				<button id="first">First</button>
				<button id="last">Last</button>
			</div>
		`);
		const action = focusTrap(trapNode, {});
		expect(document.activeElement?.id).toBe("first");

		trapNode.querySelector<HTMLElement>("#last")!.focus();
		pressTab();
		// Wraps to the first REAL control; a ghost at the head of the cycle
		// swallows the wrap and strands focus on the invisible row.
		expect(document.activeElement?.id).toBe("first");

		pressTab({ shiftKey: true });
		expect(document.activeElement?.id).toBe("last");

		action?.destroy?.();
	});

	// The other half of the rule: `visibility` DOES inherit, so a descendant
	// that opts back in with `visibility: visible` is genuinely on screen and
	// focusable. Walking ancestors for that property too would wrongly filter
	// it out.
	it("keeps a control that re-declares visibility:visible under a hidden ancestor", () => {
		const trapNode = setup(`
			<div id="trap">
				<div style="visibility: hidden">
					<button id="revealed" style="visibility: visible">Revealed</button>
				</div>
			</div>
		`);
		const action = focusTrap(trapNode, {});
		expect(document.activeElement?.id).toBe("revealed");
		action?.destroy?.();
	});
});

// `onActivate` is the answer to a close that ANIMATES. An action's
// `destroy()` is delayed by the exit transition, so a trap that only returns
// focus there would leave a keyboard user on `<body>` for the whole fade —
// Svelte sets `inert` on the panel the instant the exit starts, which drops
// focus out of it. The handle runs the same chain at the dismiss instant.
describe("focusTrap — the eager return handle", () => {
	let container: HTMLElement;

	afterEach(() => {
		container?.remove();
		document.body.innerHTML = "";
		vi.restoreAllMocks();
	});

	function setup(innerHtml: string) {
		container = document.createElement("div");
		container.innerHTML = innerHtml;
		document.body.appendChild(container);
		return container.querySelector<HTMLElement>("#trap")!;
	}

	function withOutsideTrigger() {
		const outside = document.createElement("button");
		outside.id = "outside";
		document.body.appendChild(outside);
		outside.focus();
		return outside;
	}

	it("hands the caller a function exactly once, synchronously, during action creation", () => {
		const trapNode = setup(`<div id="trap"><button id="a">A</button></div>`);
		const handles: unknown[] = [];

		const trap = focusTrap(trapNode, { onActivate: (r) => handles.push(r) });

		expect(handles).toHaveLength(1);
		expect(typeof handles[0]).toBe("function");
		trap?.destroy?.();
	});

	it("hands it over AFTER the initial focus move, so the handle restores what the trap displaced", () => {
		const outside = withOutsideTrigger();
		const trapNode = setup(`<div id="trap"><button id="a">A</button></div>`);

		let activeAtHandover: Element | null = null;
		const trap = focusTrap(trapNode, {
			onActivate: () => (activeAtHandover = document.activeElement),
		});

		expect(activeAtHandover).toBe(trapNode.querySelector("#a"));
		trap?.destroy?.();
		outside.remove();
	});

	it("returns focus immediately when called, long before destroy()", () => {
		const outside = withOutsideTrigger();
		const trapNode = setup(`<div id="trap"><button id="a">A</button></div>`);

		let returnNow: (() => void) | null = null;
		const trap = focusTrap(trapNode, { onActivate: (r) => (returnNow = r) });
		expect(document.activeElement?.id).toBe("a");

		returnNow!();

		// The node is still mounted and destroy() has not run — this is the
		// window an animated exit lives in.
		expect(trapNode.isConnected).toBe(true);
		expect(document.activeElement).toBe(outside);

		trap?.destroy?.();
		outside.remove();
	});

	it("is idempotent: calling the handle twice moves focus exactly once", () => {
		const outside = withOutsideTrigger();
		const trapNode = setup(`<div id="trap"><button id="a">A</button></div>`);

		let returnNow: (() => void) | null = null;
		const trap = focusTrap(trapNode, { onActivate: (r) => (returnNow = r) });

		const focusSpy = vi.spyOn(outside, "focus");
		returnNow!();
		returnNow!();

		expect(focusSpy).toHaveBeenCalledTimes(1);
		trap?.destroy?.();
		outside.remove();
	});

	it("disarms destroy(): the handle then the unmount still moves focus exactly once", () => {
		const outside = withOutsideTrigger();
		const trapNode = setup(`<div id="trap"><button id="a">A</button></div>`);

		let returnNow: (() => void) | null = null;
		const trap = focusTrap(trapNode, { onActivate: (r) => (returnNow = r) });

		const focusSpy = vi.spyOn(outside, "focus");
		returnNow!();
		trap?.destroy?.();

		expect(focusSpy).toHaveBeenCalledTimes(1);
		expect(document.activeElement).toBe(outside);
		outside.remove();
	});

	// The owner-frozen answer to a caller that contradicts itself: asking for
	// the handle IS asking for the return, so the handle wins. `returnFocus`
	// governs the unmount path only.
	it("returnFocus: false does not disable the handle — it only disables the unmount path", () => {
		const outside = withOutsideTrigger();
		const trapNode = setup(`<div id="trap"><button id="a">A</button></div>`);

		let returnNow: (() => void) | null = null;
		const trap = focusTrap(trapNode, {
			returnFocus: false,
			onActivate: (r) => (returnNow = r),
		});
		expect(document.activeElement?.id).toBe("a");

		returnNow!();
		expect(document.activeElement).toBe(outside);

		trap?.destroy?.();
		outside.remove();
	});

	it("returnFocus: false with no handle still returns nothing on destroy, as before", () => {
		const outside = withOutsideTrigger();
		const trapNode = setup(`<div id="trap"><button id="a">A</button></div>`);

		const trap = focusTrap(trapNode, { returnFocus: false });
		trap?.destroy?.();

		expect(document.activeElement?.id).toBe("a");
		outside.remove();
	});

	it("runs the same three-step chain as destroy(), falling back when the original is gone", () => {
		const outside = withOutsideTrigger();
		const fallback = document.createElement("button");
		fallback.id = "fallback";
		document.body.appendChild(fallback);
		const trapNode = setup(`<div id="trap"><button id="a">A</button></div>`);

		let returnNow: (() => void) | null = null;
		const trap = focusTrap(trapNode, {
			fallbackFocus: () => fallback,
			onActivate: (r) => (returnNow = r),
		});

		outside.remove();
		returnNow!();

		expect(document.activeElement).toBe(fallback);
		trap?.destroy?.();
		fallback.remove();
	});

	it("omitting onActivate leaves the destroy-time return exactly as it was", () => {
		const outside = withOutsideTrigger();
		const trapNode = setup(`<div id="trap"><button id="a">A</button></div>`);

		const trap = focusTrap(trapNode, {});
		expect(document.activeElement?.id).toBe("a");

		trap?.destroy?.();
		expect(document.activeElement).toBe(outside);
		outside.remove();
	});
});

// A reopen DURING the exit is not a new mount: Svelte reverses the outro and
// resumes the same branch, so the action is never re-created and neither the
// initial focus move nor `onActivate` runs again. `rearm` — the second
// function handed to `onActivate` — is what puts focus back inside the panel
// and un-spends the eager return, so the NEXT dismiss still returns focus.
// Without it a reopened `aria-modal` panel sits open with focus on the
// trigger behind it, and every later close of that instance returns focus
// nowhere at all.
describe("focusTrap — re-arming after a reopen mid-exit", () => {
	let container: HTMLElement;

	afterEach(() => {
		container?.remove();
		document.body.innerHTML = "";
		vi.restoreAllMocks();
	});

	function setup(innerHtml: string) {
		container = document.createElement("div");
		container.innerHTML = innerHtml;
		document.body.appendChild(container);
		return container.querySelector<HTMLElement>("#trap")!;
	}

	function withOutsideTrigger() {
		const outside = document.createElement("button");
		outside.id = "outside";
		document.body.appendChild(outside);
		outside.focus();
		return outside;
	}

	it("hands over a re-arm function alongside the return handle, at the same moment", () => {
		const trapNode = setup(`<div id="trap"><button id="a">A</button></div>`);
		const args: unknown[][] = [];

		const trap = focusTrap(trapNode, { onActivate: (...rest) => args.push(rest) });

		expect(args).toHaveLength(1);
		// `!` only: this package compiles under `noUncheckedIndexedAccess`,
		// where `args[0]` is `unknown[] | undefined`. The preceding assertion
		// is the guard; everything else in this file is the Svelte bytes.
		expect(args[0]).toHaveLength(2);
		expect(typeof args[0]![0]).toBe("function");
		expect(typeof args[0]![1]).toBe("function");
		trap?.destroy?.();
	});

	it("puts focus back inside the trap after the eager return moved it out", () => {
		const outside = withOutsideTrigger();
		const trapNode = setup(`<div id="trap"><button id="a">A</button></div>`);

		let returnNow: (() => void) | null = null;
		let rearm: (() => void) | null = null;
		const trap = focusTrap(trapNode, {
			onActivate: (r, again) => {
				returnNow = r;
				rearm = again;
			},
		});

		// Dismiss: the eager return puts focus on the trigger while the panel
		// is still mounted and fading.
		returnNow!();
		expect(document.activeElement).toBe(outside);

		// Reopen mid-fade: the same action instance is still mounted.
		rearm!();

		expect(trapNode.contains(document.activeElement)).toBe(true);
		expect(document.activeElement?.id).toBe("a");
		trap?.destroy?.();
		outside.remove();
	});

	it("re-arms destroy(): the dismiss after a reopen still returns focus", () => {
		const outside = withOutsideTrigger();
		const trapNode = setup(`<div id="trap"><button id="a">A</button></div>`);

		let returnNow: (() => void) | null = null;
		let rearm: (() => void) | null = null;
		const trap = focusTrap(trapNode, {
			onActivate: (r, again) => {
				returnNow = r;
				rearm = again;
			},
		});

		returnNow!();
		rearm!();
		trap?.destroy?.();

		expect(document.activeElement).toBe(outside);
		outside.remove();
	});

	it("re-arms the handle itself: the next outrostart returns focus again", () => {
		const outside = withOutsideTrigger();
		const trapNode = setup(`<div id="trap"><button id="a">A</button></div>`);

		let returnNow: (() => void) | null = null;
		let rearm: (() => void) | null = null;
		const trap = focusTrap(trapNode, {
			onActivate: (r, again) => {
				returnNow = r;
				rearm = again;
			},
		});

		const focusSpy = vi.spyOn(outside, "focus");
		returnNow!(); // first dismiss
		rearm!(); // reopened mid-fade
		returnNow!(); // second, genuine dismiss

		expect(focusSpy).toHaveBeenCalledTimes(2);
		expect(document.activeElement).toBe(outside);

		// And it is still idempotent within that second activation.
		returnNow!();
		expect(focusSpy).toHaveBeenCalledTimes(2);

		trap?.destroy?.();
		outside.remove();
	});

	it("does not move focus when it is already inside the trap", () => {
		const outside = withOutsideTrigger();
		const trapNode = setup(
			`<div id="trap"><button id="a">A</button><button id="b">B</button></div>`
		);

		let rearm: (() => void) | null = null;
		const trap = focusTrap(trapNode, { onActivate: (_r, again) => (rearm = again) });

		// The very first `introstart` fires with focus already where
		// `focusInitial` just put it, and a user may since have tabbed on.
		const second = trapNode.querySelector<HTMLElement>("#b")!;
		second.focus();
		rearm!();

		expect(document.activeElement).toBe(second);
		trap?.destroy?.();
		outside.remove();
	});

	it("honours initialFocus when it re-arms, not just the first focusable", () => {
		const outside = withOutsideTrigger();
		const trapNode = setup(
			`<div id="trap"><button id="a">A</button><button id="b">B</button></div>`
		);
		const initial = trapNode.querySelector<HTMLElement>("#b")!;

		let returnNow: (() => void) | null = null;
		let rearm: (() => void) | null = null;
		const trap = focusTrap(trapNode, {
			initialFocus: initial,
			onActivate: (r, again) => {
				returnNow = r;
				rearm = again;
			},
		});
		expect(document.activeElement).toBe(initial);

		returnNow!();
		rearm!();

		expect(document.activeElement).toBe(initial);
		trap?.destroy?.();
		outside.remove();
	});

	// `update()` used to store `returnFocus` and `fallbackFocus` but drop
	// `initialFocus`, so `rearm()` kept honouring whatever target the action
	// mounted with. A dialog that retargets between form steps would then
	// reopen onto the previous step's field — or onto nothing, if that field
	// had been removed with its step.
	it("re-arms onto the CURRENT initialFocus, not the one it mounted with", () => {
		const outside = withOutsideTrigger();
		const trapNode = setup(
			`<div id="trap"><button id="a">A</button><button id="b">B</button></div>`
		);
		const a = trapNode.querySelector<HTMLElement>("#a")!;
		const b = trapNode.querySelector<HTMLElement>("#b")!;

		let returnNow: (() => void) | null = null;
		let rearm: (() => void) | null = null;
		const trap = focusTrap(trapNode, {
			initialFocus: a,
			onActivate: (r, again) => {
				returnNow = r;
				rearm = again;
			},
		});
		expect(document.activeElement).toBe(a);

		// The caller retargets while the surface is still mounted.
		trap?.update?.({ initialFocus: b });

		returnNow!();
		rearm!();

		expect(document.activeElement).toBe(b);
		trap?.destroy?.();
		outside.remove();
	});

	// `previouslyFocused` was captured once at mount, so a surface reopened
	// from a DIFFERENT control returned focus to the first opener on its next
	// dismissal — or fell through to the fallback, if that opener was gone.
	it("returns focus to the control that reopened it, not the original opener", () => {
		const first = withOutsideTrigger();
		const second = document.createElement("button");
		second.id = "second";
		document.body.appendChild(second);
		const trapNode = setup(`<div id="trap"><button id="a">A</button></div>`);

		let returnNow: (() => void) | null = null;
		let rearm: (() => void) | null = null;
		const trap = focusTrap(trapNode, {
			onActivate: (r, again) => {
				returnNow = r;
				rearm = again;
			},
		});

		returnNow!();
		expect(document.activeElement).toBe(first);

		// A different control reopens the surface mid-exit.
		second.focus();
		rearm!();
		expect(trapNode.contains(document.activeElement)).toBe(true);

		trap?.destroy?.();
		expect(document.activeElement).toBe(second);

		first.remove();
		second.remove();
	});

	// Svelte marks the exiting panel `inert`, which drops focus to <body>.
	// Adopting that as the new return target would trade a real opener for
	// one that clears focus, so the recapture skips it.
	it("does not adopt document.body as the return target when re-arming", () => {
		const outside = withOutsideTrigger();
		const trapNode = setup(`<div id="trap"><button id="a">A</button></div>`);

		let returnNow: (() => void) | null = null;
		let rearm: (() => void) | null = null;
		const trap = focusTrap(trapNode, {
			onActivate: (r, again) => {
				returnNow = r;
				rearm = again;
			},
		});

		returnNow!();
		document.body.focus();
		rearm!();
		trap?.destroy?.();

		expect(document.activeElement).toBe(outside);
		outside.remove();
	});

	it("leaves a trap that never took the handle untouched", () => {
		const outside = withOutsideTrigger();
		const trapNode = setup(`<div id="trap"><button id="a">A</button></div>`);

		const trap = focusTrap(trapNode, {});
		expect(document.activeElement?.id).toBe("a");

		trap?.destroy?.();
		expect(document.activeElement).toBe(outside);
		outside.remove();
	});
});

// Safari's default keyboard setting leaves buttons out of the Tab order, so
// its own Tab from a field can skip the panel's remaining buttons and leave
// the trap mid-cycle. jsdom has no native traversal: each test plays the
// browser's part by dispatching the Tab and then moving focus itself.
describe("focusTrap: a mid-cycle Tab the browser takes out of the panel", () => {
	afterEach(() => {
		vi.useRealTimers();
		document.body.innerHTML = "";
	});

	function mount() {
		document.body.innerHTML = `
			<button id="before">before</button>
			<div id="trap">
				<button id="a">A</button>
				<input id="b" />
				<button id="c">C</button>
			</div>
			<button id="after">after</button>
		`;
		const trapNode = document.getElementById("trap")!;
		const trap = focusTrap(trapNode);
		return { trapNode, trap };
	}

	function tab(shiftKey = false) {
		const event = new KeyboardEvent("keydown", {
			key: "Tab",
			shiftKey,
			bubbles: true,
			cancelable: true,
		});
		document.activeElement?.dispatchEvent(event);
		return event;
	}

	it("sends a forward Tab that left the panel to the control it skipped", () => {
		vi.useFakeTimers();
		mount();
		document.getElementById("b")!.focus();

		expect(tab().defaultPrevented).toBe(false);
		document.getElementById("after")!.focus();
		vi.runAllTimers();

		expect(document.activeElement?.id).toBe("c");
	});

	it("sends a backward Tab that left the panel to the control it skipped", () => {
		vi.useFakeTimers();
		mount();
		document.getElementById("b")!.focus();

		expect(tab(true).defaultPrevented).toBe(false);
		document.getElementById("before")!.focus();
		vi.runAllTimers();

		expect(document.activeElement?.id).toBe("a");
	});

	it("also catches a Tab that drops focus to the document", () => {
		vi.useFakeTimers();
		mount();
		const b = document.getElementById("b")!;
		b.focus();

		tab();
		b.blur();
		vi.runAllTimers();

		expect(document.activeElement?.id).toBe("c");
	});

	it("leaves a Tab that stays inside the panel alone", () => {
		vi.useFakeTimers();
		mount();
		document.getElementById("a")!.focus();

		tab();
		document.getElementById("b")!.focus();
		vi.runAllTimers();

		expect(document.activeElement?.id).toBe("b");
	});

	it("does not pull back focus that leaves without a Tab", () => {
		vi.useFakeTimers();
		mount();
		document.getElementById("b")!.focus();

		tab();
		vi.runAllTimers(); // the Tab's task is over: the guard is disarmed
		document.getElementById("after")!.focus();
		vi.runAllTimers();

		expect(document.activeElement?.id).toBe("after");
	});

	it("stands down once destroyed", () => {
		vi.useFakeTimers();
		const { trap } = mount();
		document.getElementById("b")!.focus();

		tab();
		document.getElementById("after")!.focus();
		trap?.destroy?.();
		document.getElementById("after")!.focus();
		vi.runAllTimers();

		expect(document.activeElement?.id).toBe("after");
	});
});
