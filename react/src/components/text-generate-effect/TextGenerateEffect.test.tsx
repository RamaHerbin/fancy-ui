import { describe, it, expect, vi } from "vitest";
import { act, render } from "@testing-library/react";
import { TextGenerateEffect } from "./TextGenerateEffect.js";

// The reveal is state-driven: advance fake time inside act so each word's
// update commits before the assertions read the DOM.
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe("TextGenerateEffect", () => {
	it("renders all words as spans", () => {
		const { container } = render(<TextGenerateEffect words="hello world test" />);
		const spans = container.querySelectorAll("span");
		expect(spans.length).toBe(3);
	});

	it("words start hidden with blur", () => {
		const { container } = render(<TextGenerateEffect words="fade in" />);
		const spans = container.querySelectorAll("span");
		expect(spans[0]!.style.opacity).toBe("");
		expect(spans[0]!.style.getPropertyValue("--tge-blur")).toContain("blur(10px)");
	});

	it("words start hidden without blur when filter is false", () => {
		const { container } = render(<TextGenerateEffect words="no blur" filter={false} />);
		const spans = container.querySelectorAll("span");
		expect(spans[0]!.style.opacity).toBe("");
		expect(spans[0]!.style.getPropertyValue("--tge-blur")).toBe("none");
	});

	it("reveals words after stagger delay", async () => {
		vi.useFakeTimers();
		const { container } = render(<TextGenerateEffect words="one two three" stagger={100} />);
		const spans = container.querySelectorAll("span");

		// Flush the outer setTimeout(fn, 0) + first word setTimeout(fn, 0)
		await advance(1);
		expect(spans[0]!.style.opacity).toBe("1");
		expect(spans[1]!.style.opacity).toBe("");

		// After 100ms — second word
		await advance(100);
		expect(spans[1]!.style.opacity).toBe("1");
		expect(spans[2]!.style.opacity).toBe("");

		// After 200ms — third word
		await advance(100);
		expect(spans[2]!.style.opacity).toBe("1");

		vi.useRealTimers();
	});

	it("respects initial delay", async () => {
		vi.useFakeTimers();
		const { container } = render(<TextGenerateEffect words="delayed text" delay={500} />);
		const spans = container.querySelectorAll("span");

		await advance(499);
		expect(spans[0]!.style.opacity).toBe("");

		await advance(2);
		expect(spans[0]!.style.opacity).toBe("1");

		vi.useRealTimers();
	});

	it("applies custom class", () => {
		const { container } = render(<TextGenerateEffect words="styled" className="my-class" />);
		const wrapper = container.firstElementChild as HTMLElement;
		expect(wrapper.className).toContain("my-class");
	});

	it("sets the custom duration as a custom property", () => {
		const { container } = render(<TextGenerateEffect words="fast" duration={0.3} />);
		const span = container.querySelector("span") as HTMLElement;
		expect(span.style.getPropertyValue("--tge-duration")).toBe("0.3s");
	});

	it("picks up a filter change made mid-reveal", async () => {
		vi.useFakeTimers();
		const { container, rerender } = render(
			<TextGenerateEffect words="one two three" stagger={100} />
		);
		const spans = container.querySelectorAll("span");

		await advance(1);
		expect(spans[0]!.style.filter).toBe("blur(0px)");

		rerender(<TextGenerateEffect words="one two three" stagger={100} filter={false} />);

		// The word revealed after the change uses the current filter value.
		await advance(100);
		expect(spans[1]!.style.opacity).toBe("1");
		expect(spans[1]!.style.filter).toBe("none");

		vi.useRealTimers();
	});

	it("picks up a stagger change made before the reveal starts", async () => {
		vi.useFakeTimers();
		const { container, rerender } = render(
			<TextGenerateEffect words="one two three" delay={500} stagger={100} />
		);
		const spans = container.querySelectorAll("span");

		rerender(<TextGenerateEffect words="one two three" delay={500} stagger={1000} />);

		await advance(501);
		expect(spans[0]!.style.opacity).toBe("1");

		// The old 100ms spacing would have revealed the second word by now.
		await advance(100);
		expect(spans[1]!.style.opacity).toBe("");

		await advance(900);
		expect(spans[1]!.style.opacity).toBe("1");

		vi.useRealTimers();
	});

	it("reveals every word of a new words value and drops the old ones", async () => {
		vi.useFakeTimers();
		const { container, rerender } = render(<TextGenerateEffect words="alpha beta" stagger={100} />);

		// Let the first reveal finish.
		await advance(1000);
		for (const span of container.querySelectorAll("span")) {
			expect(span.style.opacity).toBe("1");
		}

		rerender(<TextGenerateEffect words="gamma delta epsilon" stagger={100} />);

		// The new words reveal with the same stagger, starting hidden.
		let spans = container.querySelectorAll("span");
		expect(spans[0]!.style.opacity).toBe("");
		await advance(1);
		expect(spans[0]!.style.opacity).toBe("1");
		expect(spans[1]!.style.opacity).toBe("");

		await advance(1000);
		spans = container.querySelectorAll("span");
		expect([...spans].map((s) => s.textContent?.trim())).toEqual(["gamma", "delta", "epsilon"]);
		for (const span of spans) {
			expect(span.style.opacity).toBe("1");
		}
		expect(container.textContent).not.toMatch(/alpha|beta/);

		vi.useRealTimers();
	});
});
