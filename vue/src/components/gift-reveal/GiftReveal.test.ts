import { render, cleanup, fireEvent } from "@testing-library/vue";
import { h, nextTick } from "vue";
import { afterEach, describe, it, expect, vi } from "vitest";
import GiftReveal from "./GiftReveal.vue";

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

const root = (c: Element) => c.querySelector(".ft-gift-reveal") as HTMLDivElement;
const button = (c: Element) => c.querySelector(".gr-button") as HTMLButtonElement;
const content = (c: Element) => c.querySelector(".gr-content") as HTMLDivElement;
const isInert = (el: HTMLElement) =>
	el.hasAttribute("inert") || (el as HTMLElement & { inert?: boolean }).inert === true;
const hello = { default: () => h("p", "Hello") };

describe("GiftReveal", () => {
	afterEach(() => {
		cleanup();
		vi.unstubAllGlobals();
	});

	it("renders a closed box as a labelled button, and merges class", () => {
		const { container } = render(GiftReveal, { props: { class: "my-gift" }, slots: hello });
		expect(root(container).className).toContain("ft-gift-reveal");
		expect(root(container).className).toContain("my-gift");
		const b = button(container);
		expect(b.type).toBe("button");
		expect(b.getAttribute("aria-label")).toBe("Open");
		expect(b.getAttribute("aria-expanded")).toBe("false");
		expect(b.getAttribute("aria-controls")).toBe(content(container).id);
	});

	it("hides the content from assistive tech and focus until it opens", async () => {
		const { container } = render(GiftReveal, { slots: hello });
		expect(content(container).getAttribute("aria-hidden")).toBe("true");
		expect(isInert(content(container))).toBe(true);
		await fireEvent.click(button(container));
		expect(content(container).hasAttribute("aria-hidden")).toBe(false);
		expect(isInert(content(container))).toBe(false);
	});

	it("opens and closes on click, emits update:open and tells the listeners", async () => {
		const onOpen = vi.fn();
		const onClose = vi.fn();
		const { container, emitted } = render(GiftReveal, { props: { onOpen, onClose } });
		await fireEvent.click(button(container));
		expect(root(container).hasAttribute("data-open")).toBe(true);
		expect(root(container).hasAttribute("data-animate")).toBe(true);
		expect(button(container).getAttribute("aria-expanded")).toBe("true");
		await fireEvent.click(button(container));
		expect(root(container).hasAttribute("data-open")).toBe(false);
		expect(onOpen).toHaveBeenCalledTimes(1);
		expect(onClose).toHaveBeenCalledTimes(1);
		expect(emitted()["update:open"]).toEqual([[true], [false]]);
	});

	it("keeps focus on the box when opened from the keyboard", async () => {
		const { container } = render(GiftReveal, { slots: hello });
		button(container).focus();
		await fireEvent.click(button(container));
		expect(document.activeElement).toBe(button(container));
	});

	it("once: opens but cannot be closed by a press", async () => {
		const { container } = render(GiftReveal, { props: { once: true } });
		await fireEvent.click(button(container));
		expect(button(container).getAttribute("aria-disabled")).toBe("true");
		await fireEvent.click(button(container));
		expect(root(container).hasAttribute("data-open")).toBe(true);
	});

	it("manual: a press does nothing, the open model does everything", async () => {
		const onOpen = vi.fn();
		const { container, rerender } = render(GiftReveal, { props: { trigger: "manual", onOpen } });
		await fireEvent.click(button(container));
		expect(root(container).hasAttribute("data-open")).toBe(false);
		await rerender({ trigger: "manual", onOpen, open: true });
		expect(root(container).hasAttribute("data-open")).toBe(true);
		expect(onOpen).toHaveBeenCalledTimes(1);
	});

	it("mounts open without replaying the opening", () => {
		const onOpen = vi.fn();
		const { container } = render(GiftReveal, { props: { open: true, onOpen } });
		expect(root(container).hasAttribute("data-open")).toBe(true);
		expect(root(container).hasAttribute("data-animate")).toBe(false);
		expect(onOpen).not.toHaveBeenCalled();
	});

	it("writes colours, size and timeline as custom properties, live", async () => {
		const { container, rerender } = render(GiftReveal, {
			props: { color: "#abc", size: 200, speed: 2 },
		});
		expect(root(container).style.getPropertyValue("--gr-color")).toBe("#aabbcc");
		expect(root(container).style.getPropertyValue("--gr-size")).toBe("200px");
		expect(root(container).style.getPropertyValue("--gr-o-lid-delay")).toBe("450ms");
		await rerender({ color: "#abc", size: 120, speed: 1 });
		expect(root(container).style.getPropertyValue("--gr-size")).toBe("120px");
		expect(root(container).style.getPropertyValue("--gr-o-lid-delay")).toBe("900ms");
	});

	it("reduced motion: marks the root and switches to the cross-fade timeline", async () => {
		stubReducedMotion(true);
		const { container } = render(GiftReveal);
		// the preference is read on mount, never during the first render (SSR-safe)
		await nextTick();
		expect(root(container).dataset.motion).toBe("reduced");
		expect(root(container).style.getPropertyValue("--gr-o-lid-delay")).toBe("0ms");
	});

	it("keeps the decorative layers away from assistive tech", () => {
		const { container } = render(GiftReveal, { props: { label: "Open your gift" } });
		expect(button(container).getAttribute("aria-label")).toBe("Open your gift");
		expect(container.querySelector(".gr-burst")!.getAttribute("aria-hidden")).toBe("true");
		expect(container.querySelector(".gr-spill")!.getAttribute("aria-hidden")).toBe("true");
	});
});
