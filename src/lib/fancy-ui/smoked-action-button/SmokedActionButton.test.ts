import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { createRawSnippet, tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SmokedActionButton from "./SmokedActionButton.svelte";

function makeShape() {
	return { update: vi.fn(), remove: vi.fn(), press: vi.fn(), release: vi.fn(), hover: vi.fn() };
}
let shapes: ReturnType<typeof makeShape>[] = [];
const view = {
	addShape: vi.fn(() => {
		const s = makeShape();
		shapes.push(s);
		return s;
	}),
	update: vi.fn(),
	refresh: vi.fn(),
	detach: vi.fn(),
};
const attach = vi.fn<(...args: unknown[]) => typeof view | null>(() => view);

vi.mock("../_internals/glass/glass-engine.js", async (original) => ({
	...(await original<typeof import("../_internals/glass/glass-engine")>()),
	attachGlass: (...args: unknown[]) => attach(...args),
}));

function setReducedMotion(matches: boolean): void {
	window.matchMedia = ((query: string) => ({
		matches: matches && query.includes("reduce"),
		media: query,
		addEventListener: () => {},
		removeEventListener: () => {},
	})) as unknown as typeof window.matchMedia;
}

let frames: FrameRequestCallback[] = [];
let now = 0;
function runFrames(ms: number): void {
	const end = now + ms;
	while (now < end && frames.length) {
		now += 16;
		const batch = frames;
		frames = [];
		for (const f of batch) f(now);
	}
}

/** Forced colours on, reduced motion off. */
function setForcedColors(): void {
	window.matchMedia = ((query: string) => ({
		matches: query.includes("forced-colors"),
		media: query,
		addEventListener: () => {},
		removeEventListener: () => {},
	})) as unknown as typeof window.matchMedia;
}

const label = createRawSnippet(() => ({ render: () => "<span>Save</span>" }));

function deferred() {
	let resolve!: () => void;
	let reject!: (e: unknown) => void;
	const promise = new Promise<void>((a, b) => {
		resolve = a;
		reject = b;
	});
	return { promise, resolve, reject };
}

const flushPromises = async () => {
	await Promise.resolve();
	await Promise.resolve();
	await tick();
};

describe("SmokedActionButton", () => {
	beforeEach(() => {
		shapes = [];
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.addShape.mockClear();
		view.update.mockClear();
		view.detach.mockClear();
		setReducedMotion(true);
		frames = [];
		now = 0;
		vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
			frames.push(cb);
			return frames.length;
		});
		vi.stubGlobal("cancelAnimationFrame", () => {
			frames = [];
		});
		vi.spyOn(performance, "now").mockImplementation(() => now);
	});

	afterEach(() => {
		cleanup();
		vi.useRealTimers();
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it("renders a native button named by its label, a canvas and a status region outside it", () => {
		const { getByRole, container } = render(SmokedActionButton, { props: { children: label } });
		const button = getByRole("button", { name: "Save" });
		expect(button.getAttribute("type")).toBe("button");
		const host = container.querySelector(".fancy-smoked-action")!;
		expect(host.hasAttribute("data-glass-host")).toBe(true);
		expect(host.querySelector("canvas")!.getAttribute("aria-hidden")).toBe("true");
		const status = host.querySelector('[role="status"]')!;
		expect(button.contains(status)).toBe(false);
		expect(status.textContent).toBe("");
	});

	it("attaches one view on the outer element with the button as its body shape", () => {
		const { getByRole, container } = render(SmokedActionButton, {
			props: { children: label, glow: "cyan" },
		});
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts.host).toBe(container.querySelector(".fancy-smoked-action"));
		expect(view.addShape).toHaveBeenCalledWith(
			getByRole("button"),
			expect.objectContaining({ kind: "body", glow: "cyan", press: true })
		);
	});

	it("is busy while the action runs: aria-busy, focusable, further clicks ignored", async () => {
		const job = deferred();
		const onAction = vi.fn(() => job.promise);
		const onclick = vi.fn();
		const { getByRole, container } = render(SmokedActionButton, {
			props: { children: label, onAction, onclick, pendingLabel: "Saving" },
		});
		const button = getByRole("button") as HTMLButtonElement;
		await fireEvent.click(button);
		expect(onAction).toHaveBeenCalledTimes(1);
		expect(onclick).toHaveBeenCalledTimes(1);
		expect(button.getAttribute("aria-busy")).toBe("true");
		expect(button.disabled).toBe(false);
		expect(button.getAttribute("data-state")).toBe("pending");
		expect(container.querySelector('[role="status"]')!.textContent).toBe("Saving");
		expect(getByRole("button", { name: "Saving" })).toBe(button);
		await fireEvent.click(button);
		expect(onAction).toHaveBeenCalledTimes(1);
		expect(onclick).toHaveBeenCalledTimes(1);
		job.resolve();
		await flushPromises();
		expect(button.hasAttribute("aria-busy")).toBe(false);
	});

	it("shows and announces success, then returns to idle after resetAfter", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const job = deferred();
		const { getByRole, container } = render(SmokedActionButton, {
			props: {
				children: label,
				onAction: () => job.promise,
				successLabel: "Saved",
				resetAfter: 900,
			},
		});
		await fireEvent.click(getByRole("button"));
		job.resolve();
		await flushPromises();
		const host = container.querySelector(".fancy-smoked-action")!;
		expect(host.getAttribute("data-state")).toBe("success");
		expect(container.querySelector('[role="status"]')!.textContent).toBe("Saved");
		expect(getByRole("button", { name: "Saved" })).toBeTruthy();
		// the glass answers in green from the centre
		expect(shapes[0]!.update).toHaveBeenLastCalledWith(expect.objectContaining({ glow: "green" }));
		expect(shapes[0]!.press).toHaveBeenCalledWith();
		vi.advanceTimersByTime(900);
		await tick();
		expect(host.getAttribute("data-state")).toBe("idle");
		expect(getByRole("button", { name: "Save" })).toBeTruthy();
	});

	it("never stays pending: a rejection or a throw shows the error assertively", async () => {
		const job = deferred();
		const { getByRole, container, unmount } = render(SmokedActionButton, {
			props: { children: label, onAction: () => job.promise, errorLabel: "Offline" },
		});
		await fireEvent.click(getByRole("button"));
		job.reject(new Error("no network"));
		await flushPromises();
		const status = container.querySelector('[role="status"]')!;
		expect(status.textContent).toBe("Offline");
		expect(status.getAttribute("aria-live")).toBe("assertive");
		expect(getByRole("button").hasAttribute("aria-busy")).toBe(false);
		unmount();

		const thrown = render(SmokedActionButton, {
			props: {
				children: label,
				onAction: () => {
					throw new Error("sync");
				},
			},
		});
		await fireEvent.click(thrown.getByRole("button"));
		await tick();
		expect(thrown.container.querySelector(".fancy-smoked-action")!.getAttribute("data-state")).toBe(
			"error"
		);
	});

	it("retries from the error state", async () => {
		const onAction = vi.fn(() => Promise.reject(new Error("x")));
		const { getByRole } = render(SmokedActionButton, { props: { children: label, onAction } });
		await fireEvent.click(getByRole("button"));
		await flushPromises();
		await fireEvent.click(getByRole("button"));
		expect(onAction).toHaveBeenCalledTimes(2);
	});

	it("writes nothing after an unmount during pending", async () => {
		const job = deferred();
		const errors = vi.spyOn(console, "error").mockImplementation(() => {});
		const { getByRole, unmount } = render(SmokedActionButton, {
			props: { children: label, onAction: () => job.promise },
		});
		await fireEvent.click(getByRole("button"));
		unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
		job.resolve();
		await flushPromises();
		expect(errors).not.toHaveBeenCalled();
	});

	it("detaches a droplet shape, docks it, and melts it back before the outcome shows", async () => {
		setReducedMotion(false);
		const job = deferred();
		const { getByRole, container } = render(SmokedActionButton, {
			props: { children: label, onAction: () => job.promise },
		});
		await fireEvent.click(getByRole("button"));
		expect(view.addShape).toHaveBeenCalledTimes(2);
		expect(view.addShape).toHaveBeenLastCalledWith(
			null,
			expect.objectContaining({ kind: "body", press: false, swell: false })
		);
		const drop = shapes[1]!;
		runFrames(300);
		expect(drop.update).toHaveBeenCalledWith(
			expect.objectContaining({ rect: expect.any(Object), radius: expect.any(Number) })
		);
		expect(view.update).toHaveBeenCalledWith({ union: expect.any(Number) });
		job.resolve();
		await flushPromises();
		const host = container.querySelector(".fancy-smoked-action")!;
		// still melting: busy, outcome not shown yet
		expect(host.getAttribute("data-state")).toBe("settling");
		expect(getByRole("button").getAttribute("aria-busy")).toBe("true");
		runFrames(2000);
		await tick();
		expect(drop.remove).toHaveBeenCalled();
		expect(host.getAttribute("data-state")).toBe("success");
		expect(frames.length).toBe(0);
	});

	it("holds a still light on the glass instead of a droplet under reduced motion", async () => {
		const job = deferred();
		const { getByRole } = render(SmokedActionButton, {
			props: { children: label, onAction: () => job.promise },
		});
		await fireEvent.click(getByRole("button"));
		expect(view.addShape).toHaveBeenCalledTimes(1);
		expect(shapes[0]!.update).toHaveBeenLastCalledWith(expect.objectContaining({ band: 0.3 }));
		job.resolve();
		await flushPromises();
		expect(shapes[0]!.update).toHaveBeenLastCalledWith(expect.objectContaining({ band: 0 }));
	});

	it("draws no droplet and leaves the icon in place under forced colours", async () => {
		setForcedColors();
		const job = deferred();
		const { getByRole, container } = render(SmokedActionButton, {
			props: { children: label, onAction: () => job.promise },
		});
		await fireEvent.click(getByRole("button"));
		runFrames(300);
		expect(view.addShape).toHaveBeenCalledTimes(1);
		const icon = container.querySelector<HTMLElement>(".fancy-smoked-action-icon")!;
		expect(icon.style.transform).toBe("");
		job.resolve();
		await flushPromises();
		expect(container.querySelector(".fancy-smoked-action")!.getAttribute("data-state")).toBe(
			"success"
		);
	});

	it("marks only its own arrow for the right-to-left flip", () => {
		const { container } = render(SmokedActionButton, { props: { children: label } });
		expect(container.querySelector(".fancy-smoked-action-icon > svg")!.classList).toContain(
			"fancy-smoked-action-arrow"
		);
		cleanup();
		const icon = createRawSnippet(() => ({ render: () => "<svg data-custom></svg>" }));
		const custom = render(SmokedActionButton, { props: { children: label, icon } });
		expect(custom.container.querySelector(".fancy-smoked-action-arrow")).toBeNull();
	});

	it("is natively disabled", async () => {
		const onAction = vi.fn();
		const { getByRole } = render(SmokedActionButton, {
			props: { children: label, onAction, disabled: true },
		});
		const button = getByRole("button") as HTMLButtonElement;
		expect(button.disabled).toBe(true);
		await fireEvent.click(button);
		expect(onAction).not.toHaveBeenCalled();
	});
});

describe("SmokedActionButton tone", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.update.mockClear();
	});

	afterEach(() => cleanup());

	it("passes the tone to the engine and the fixed tone to the host", async () => {
		const { container, rerender } = render(SmokedActionButton, { props: { children: label } });
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = container.querySelector("[data-glass-host]") as HTMLElement;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		await rerender({ children: label, tone: "day" });
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
		await rerender({ children: label, tone: "night" });
		expect(host.getAttribute("data-glass-tone")).toBe("night");
	});
});
