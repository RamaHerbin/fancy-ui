import { render, cleanup, fireEvent } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import { afterEach, describe, it, expect, vi } from "vitest";
import GiftReveal from "./GiftReveal.svelte";

const snippet = (html: string) => createRawSnippet(() => ({ render: () => html }));

function stubReducedMotion(matches: boolean) {
	vi.stubGlobal("matchMedia", (query: string) => ({
		matches,
		media: query,
		onchange: null,
		addEventListener: () => {},
		removeEventListener: () => {},
		dispatchEvent: () => false,
		addListener: () => {},
		removeListener: () => {},
	}));
}

const root = (c: HTMLElement) => c.querySelector(".ft-gift-reveal") as HTMLDivElement;
const button = (c: HTMLElement) => c.querySelector(".gr-button") as HTMLButtonElement;
const content = (c: HTMLElement) => c.querySelector(".gr-content") as HTMLDivElement;
/** jsdom has no `inert` property to reflect, so Svelte's write may land on either. */
const isInert = (el: HTMLElement) =>
	el.hasAttribute("inert") || (el as HTMLElement & { inert?: boolean }).inert === true;

describe("GiftReveal", () => {
	afterEach(() => {
		cleanup();
		vi.unstubAllGlobals();
	});

	it("renders a closed box as a labelled button, and merges class", () => {
		const { container } = render(GiftReveal, {
			props: { class: "my-gift", children: snippet("<p>Hello</p>") },
		});
		expect(root(container).className).toContain("ft-gift-reveal");
		expect(root(container).className).toContain("my-gift");
		const b = button(container);
		expect(b.tagName).toBe("BUTTON");
		expect(b.type).toBe("button");
		expect(b.getAttribute("aria-label")).toBe("Open");
		expect(b.getAttribute("aria-expanded")).toBe("false");
		expect(b.getAttribute("aria-controls")).toBe(content(container).id);
		expect(root(container).hasAttribute("data-open")).toBe(false);
	});

	it("hides the content from assistive tech and focus until it opens", async () => {
		const { container } = render(GiftReveal, { props: { children: snippet("<p>Hello</p>") } });
		expect(content(container).getAttribute("aria-hidden")).toBe("true");
		expect(isInert(content(container))).toBe(true);
		await fireEvent.click(button(container));
		expect(content(container).hasAttribute("aria-hidden")).toBe(false);
		expect(isInert(content(container))).toBe(false);
	});

	it("opens and closes on click, and tells the callbacks", async () => {
		const onopen = vi.fn();
		const onclose = vi.fn();
		const { container } = render(GiftReveal, { props: { onopen, onclose } });
		await fireEvent.click(button(container));
		expect(root(container).hasAttribute("data-open")).toBe(true);
		expect(root(container).hasAttribute("data-animate")).toBe(true);
		expect(button(container).getAttribute("aria-expanded")).toBe("true");
		await fireEvent.click(button(container));
		expect(root(container).hasAttribute("data-open")).toBe(false);
		expect(onopen).toHaveBeenCalledTimes(1);
		expect(onclose).toHaveBeenCalledTimes(1);
	});

	it("keeps focus on the box when opened from the keyboard", async () => {
		const { container } = render(GiftReveal, {
			props: { children: snippet("<a href='#x'>x</a>") },
		});
		button(container).focus();
		await fireEvent.click(button(container));
		expect(document.activeElement).toBe(button(container));
	});

	it("once: opens but cannot be closed by a press", async () => {
		const { container } = render(GiftReveal, { props: { once: true } });
		await fireEvent.click(button(container));
		expect(root(container).hasAttribute("data-open")).toBe(true);
		expect(button(container).getAttribute("aria-disabled")).toBe("true");
		await fireEvent.click(button(container));
		expect(root(container).hasAttribute("data-open")).toBe(true);
	});

	it("manual: a press does nothing, the open prop does everything", async () => {
		const onopen = vi.fn();
		const { container, rerender } = render(GiftReveal, { props: { trigger: "manual", onopen } });
		await fireEvent.click(button(container));
		expect(root(container).hasAttribute("data-open")).toBe(false);
		await rerender({ trigger: "manual", onopen, open: true });
		expect(root(container).hasAttribute("data-open")).toBe(true);
		expect(onopen).toHaveBeenCalledTimes(1);
	});

	it("mounts open without replaying the opening", () => {
		const onopen = vi.fn();
		const { container } = render(GiftReveal, { props: { open: true, onopen } });
		expect(root(container).hasAttribute("data-open")).toBe(true);
		expect(root(container).hasAttribute("data-animate")).toBe(false);
		expect(onopen).not.toHaveBeenCalled();
	});

	it("writes colours, size and timeline as custom properties, live", async () => {
		const { container, rerender } = render(GiftReveal, {
			props: { color: "#abc", size: 200, speed: 2 },
		});
		const style = root(container).style;
		expect(style.getPropertyValue("--gr-color")).toBe("#aabbcc");
		expect(style.getPropertyValue("--gr-size")).toBe("200px");
		expect(style.getPropertyValue("--gr-o-lid-delay")).toBe("450ms");
		await rerender({ color: "#abc", size: 120, speed: 1 });
		expect(root(container).style.getPropertyValue("--gr-size")).toBe("120px");
		expect(root(container).style.getPropertyValue("--gr-o-lid-delay")).toBe("900ms");
	});

	it("reduced motion: marks the root and switches to the cross-fade timeline", () => {
		stubReducedMotion(true);
		const { container } = render(GiftReveal);
		expect(root(container).dataset.motion).toBe("reduced");
		expect(root(container).style.getPropertyValue("--gr-o-lid-delay")).toBe("0ms");
	});

	it("uses a custom label", () => {
		const { container } = render(GiftReveal, { props: { label: "Open your gift" } });
		expect(button(container).getAttribute("aria-label")).toBe("Open your gift");
	});

	it("keeps the decorative layers away from assistive tech", () => {
		const { container } = render(GiftReveal);
		expect(container.querySelector(".gr-burst")!.getAttribute("aria-hidden")).toBe("true");
		expect(container.querySelector(".gr-spill")!.getAttribute("aria-hidden")).toBe("true");
	});
});
