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

	it("paints the 2D fallback when WebGL2 is there but its shaders fail", async () => {
		// A canvas keeps the first kind of context it gave out, as browsers do.
		const kinds = new WeakMap<HTMLCanvasElement, string>();
		const noop = () => {};
		const gl = {
			VERTEX_SHADER: 1,
			FRAGMENT_SHADER: 2,
			COMPILE_STATUS: 3,
			createShader: () => ({}),
			shaderSource: noop,
			compileShader: noop,
			getShaderParameter: () => false,
			deleteShader: noop,
			createProgram: () => ({}),
			getExtension: () => ({ loseContext: noop }),
		};
		const ctx2d = new Proxy({} as Record<string | symbol, unknown>, {
			get: (target, key) =>
				key in target
					? target[key]
					: key === "createLinearGradient"
						? () => ({ addColorStop: noop })
						: noop,
			set: (target, key, v) => ((target[key] = v), true),
		});
		const spy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (
			this: HTMLCanvasElement,
			kind: string
		) {
			const had = kinds.get(this);
			if (had && had !== kind) return null;
			kinds.set(this, kind);
			return (kind === "webgl2" ? gl : kind === "2d" ? ctx2d : null) as never;
		});
		try {
			let renderer: string | null = null;
			let count = 0;
			await smokedSweep({
				duration: 240,
				onCovered: () => {
					const bands = document.querySelectorAll("[data-smoked-sweep]");
					count = bands.length;
					renderer = bands[0]?.getAttribute("data-renderer") ?? null;
				},
			});
			expect(renderer).toBe("2d");
			expect(count).toBe(1);
			expect(document.querySelector("[data-smoked-sweep]")).toBeNull();
		} finally {
			spy.mockRestore();
		}
	});

	it("rejects a queued sweep as soon as it is aborted", async () => {
		const first = new AbortController();
		const running = smokedSweep({ duration: 2000, signal: first.signal });
		running.catch(() => {});
		const queued = new AbortController();
		const onCovered = vi.fn();
		const waiting = smokedSweep({ duration: 240, signal: queued.signal, onCovered });
		const t0 = performance.now();
		setTimeout(() => queued.abort(), 20);
		await expect(waiting).rejects.toMatchObject({ name: "AbortError" });
		expect(performance.now() - t0).toBeLessThan(1000);
		expect(onCovered).not.toHaveBeenCalled();
		// The sweep ahead still runs, and the queue goes on after it.
		expect(document.querySelector("[data-smoked-sweep]")).not.toBeNull();
		first.abort();
		await expect(running).rejects.toMatchObject({ name: "AbortError" });
		await expect(smokedSweep({ duration: 240 })).resolves.toBeUndefined();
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
