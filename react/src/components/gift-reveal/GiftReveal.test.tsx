import { render, cleanup, fireEvent } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, describe, it, expect, vi } from "vitest";
import { GiftReveal } from "./GiftReveal.js";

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
const isInert = (el: HTMLElement) =>
	el.hasAttribute("inert") || (el as HTMLElement & { inert?: boolean }).inert === true;

describe("GiftReveal", () => {
	afterEach(() => {
		cleanup();
		vi.unstubAllGlobals();
	});

	it("renders a closed box as a labelled button, merges className and forwards the ref", () => {
		const ref = createRef<HTMLDivElement>();
		const { container } = render(
			<GiftReveal ref={ref} className="my-gift">
				<p>Hello</p>
			</GiftReveal>
		);
		expect(root(container).className).toContain("ft-gift-reveal");
		expect(root(container).className).toContain("my-gift");
		expect(ref.current).toBe(root(container));
		const b = button(container);
		expect(b.type).toBe("button");
		expect(b.getAttribute("aria-label")).toBe("Open");
		expect(b.getAttribute("aria-expanded")).toBe("false");
		expect(b.getAttribute("aria-controls")).toBe(content(container).id);
	});

	it("hides the content from assistive tech and focus until it opens", () => {
		const { container } = render(
			<GiftReveal>
				<p>Hello</p>
			</GiftReveal>
		);
		expect(content(container).getAttribute("aria-hidden")).toBe("true");
		expect(isInert(content(container))).toBe(true);
		fireEvent.click(button(container));
		expect(content(container).hasAttribute("aria-hidden")).toBe(false);
		expect(isInert(content(container))).toBe(false);
	});

	it("uncontrolled: opens and closes on click, and tells the callbacks", () => {
		const onOpen = vi.fn();
		const onClose = vi.fn();
		const onOpenChange = vi.fn();
		const { container } = render(
			<GiftReveal onOpen={onOpen} onClose={onClose} onOpenChange={onOpenChange} />
		);
		fireEvent.click(button(container));
		expect(root(container).hasAttribute("data-open")).toBe(true);
		expect(root(container).hasAttribute("data-animate")).toBe(true);
		expect(button(container).getAttribute("aria-expanded")).toBe("true");
		fireEvent.click(button(container));
		expect(root(container).hasAttribute("data-open")).toBe(false);
		expect(onOpen).toHaveBeenCalledTimes(1);
		expect(onClose).toHaveBeenCalledTimes(1);
		expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
	});

	it("controlled: a press only asks; the open prop decides", () => {
		const onOpenChange = vi.fn();
		const onOpen = vi.fn();
		const { container, rerender } = render(
			<GiftReveal open={false} onOpenChange={onOpenChange} onOpen={onOpen} />
		);
		fireEvent.click(button(container));
		expect(onOpenChange).toHaveBeenCalledWith(true);
		expect(root(container).hasAttribute("data-open")).toBe(false);
		rerender(<GiftReveal open onOpenChange={onOpenChange} onOpen={onOpen} />);
		expect(root(container).hasAttribute("data-open")).toBe(true);
		expect(onOpen).toHaveBeenCalledTimes(1);
	});

	it("keeps focus on the box when opened from the keyboard", () => {
		const { container } = render(
			<GiftReveal>
				<a href="#x">x</a>
			</GiftReveal>
		);
		button(container).focus();
		fireEvent.click(button(container));
		expect(document.activeElement).toBe(button(container));
	});

	it("once: opens but cannot be closed by a press", () => {
		const { container } = render(<GiftReveal once />);
		fireEvent.click(button(container));
		expect(button(container).getAttribute("aria-disabled")).toBe("true");
		fireEvent.click(button(container));
		expect(root(container).hasAttribute("data-open")).toBe(true);
	});

	it("manual: a press does nothing", () => {
		const onOpenChange = vi.fn();
		const { container } = render(<GiftReveal trigger="manual" onOpenChange={onOpenChange} />);
		fireEvent.click(button(container));
		expect(root(container).hasAttribute("data-open")).toBe(false);
		expect(onOpenChange).not.toHaveBeenCalled();
	});

	it("mounts open (defaultOpen) without replaying the opening", () => {
		const onOpen = vi.fn();
		const { container } = render(<GiftReveal defaultOpen onOpen={onOpen} />);
		expect(root(container).hasAttribute("data-open")).toBe(true);
		expect(root(container).hasAttribute("data-animate")).toBe(false);
		expect(onOpen).not.toHaveBeenCalled();
	});

	it("writes colours, size and timeline as custom properties, live", () => {
		const { container, rerender } = render(<GiftReveal color="#abc" size={200} speed={2} />);
		expect(root(container).style.getPropertyValue("--gr-color")).toBe("#aabbcc");
		expect(root(container).style.getPropertyValue("--gr-size")).toBe("200px");
		expect(root(container).style.getPropertyValue("--gr-o-lid-delay")).toBe("450ms");
		rerender(<GiftReveal color="#abc" size={120} speed={1} />);
		expect(root(container).style.getPropertyValue("--gr-size")).toBe("120px");
		expect(root(container).style.getPropertyValue("--gr-o-lid-delay")).toBe("900ms");
	});

	it("reduced motion: marks the root and switches to the cross-fade timeline", () => {
		stubReducedMotion(true);
		const { container } = render(<GiftReveal />);
		expect(root(container).dataset.motion).toBe("reduced");
		expect(root(container).style.getPropertyValue("--gr-o-lid-delay")).toBe("0ms");
	});

	it("keeps the decorative layers away from assistive tech", () => {
		const { container } = render(<GiftReveal label="Open your gift" />);
		expect(button(container).getAttribute("aria-label")).toBe("Open your gift");
		expect(container.querySelector(".gr-burst")!.getAttribute("aria-hidden")).toBe("true");
		expect(container.querySelector(".gr-spill")!.getAttribute("aria-hidden")).toBe("true");
	});
});
