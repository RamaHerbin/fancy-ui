import { afterEach, describe, expect, it, vi } from "vitest";
import { smokedSweep } from "./smoked-sweep";

function setReducedMotion(matches: boolean): void {
	window.matchMedia = ((query: string) => ({
		matches: matches && query.includes("reduce"),
		media: query,
		addEventListener: () => {},
		removeEventListener: () => {},
	})) as unknown as typeof window.matchMedia;
}

afterEach(() => {
	document.querySelectorAll("[data-smoked-sweep]").forEach((n) => n.remove());
	setReducedMotion(false);
});

describe("smokedSweep", () => {
	it("covers, swaps while covered, reveals, and removes its canvas", async () => {
		const phases: string[] = [];
		let seenCanvas: Element | null = null;
		const onCovered = vi.fn(() => {
			seenCanvas = document.querySelector("[data-smoked-sweep]");
		});
		await smokedSweep({ duration: 240, onCovered, onPhase: (p) => phases.push(p) });
		expect(onCovered).toHaveBeenCalledTimes(1);
		expect(phases).toEqual(["covering", "covered", "revealing", "idle"]);
		expect(seenCanvas).not.toBeNull();
		expect(seenCanvas!.getAttribute("aria-hidden")).toBe("true");
		expect((seenCanvas as unknown as HTMLElement).style.pointerEvents).toBe("none");
		expect((seenCanvas as unknown as HTMLElement).style.position).toBe("fixed");
		expect(seenCanvas!.getAttribute("data-state")).toBe("idle");
		expect(document.querySelector("[data-smoked-sweep]")).toBeNull();
	});

	it("waits for a promise from onCovered before revealing", async () => {
		const order: string[] = [];
		await smokedSweep({
			duration: 240,
			onCovered: () =>
				new Promise<void>((r) =>
					setTimeout(() => {
						order.push("swapped");
						r();
					}, 30)
				),
			onPhase: (p) => p === "revealing" && order.push("revealing"),
		});
		expect(order).toEqual(["swapped", "revealing"]);
	});

	it("queues overlapping calls", async () => {
		const order: string[] = [];
		const a = smokedSweep({ duration: 240, onCovered: () => void order.push("a") });
		const b = smokedSweep({ duration: 240, onCovered: () => void order.push("b") });
		await Promise.all([a, b]);
		expect(order).toEqual(["a", "b"]);
	});

	it("rejects with the abort reason, removes the band, never swaps", async () => {
		const c = new AbortController();
		const onCovered = vi.fn();
		const run = smokedSweep({ duration: 2000, onCovered, signal: c.signal });
		setTimeout(() => c.abort(), 20);
		await expect(run).rejects.toMatchObject({ name: "AbortError" });
		expect(onCovered).not.toHaveBeenCalled();
		expect(document.querySelector("[data-smoked-sweep]")).toBeNull();
		// The queue is not stuck behind an aborted sweep.
		await expect(smokedSweep({ duration: 240 })).resolves.toBeUndefined();
	});

	it("rejects at once with an already aborted signal", async () => {
		const c = new AbortController();
		c.abort();
		await expect(smokedSweep({ signal: c.signal })).rejects.toMatchObject({ name: "AbortError" });
	});

	it("still reveals and then rejects when the swap throws", async () => {
		const phases: string[] = [];
		await expect(
			smokedSweep({
				duration: 240,
				onCovered: () => {
					throw new Error("swap failed");
				},
				onPhase: (p) => phases.push(p),
			})
		).rejects.toThrow("swap failed");
		expect(phases).toContain("revealing");
		expect(document.querySelector("[data-smoked-sweep]")).toBeNull();
	});

	it("cross-fades under reduced motion and resolves the same way", async () => {
		setReducedMotion(true);
		const onCovered = vi.fn();
		const t0 = performance.now();
		await smokedSweep({ duration: 4000, onCovered });
		expect(onCovered).toHaveBeenCalledTimes(1);
		// Two short fades and the hold, not the 4 s sweep.
		expect(performance.now() - t0).toBeLessThan(1500);
	});

	it("does not move focus", async () => {
		const button = document.createElement("button");
		document.body.appendChild(button);
		button.focus();
		await smokedSweep({ duration: 240 });
		expect(document.activeElement).toBe(button);
		button.remove();
	});
});
