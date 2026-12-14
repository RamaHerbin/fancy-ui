import { cleanup, fireEvent, render } from "@testing-library/vue";
import { flushPromises } from "@vue/test-utils";
import { renderToString } from "vue/server-renderer";
import { createSSRApp, h, nextTick } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SmokedActionButton from "./SmokedActionButton.vue";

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

vi.mock("../../internals/glass/glass-engine.js", async (original) => ({
	...(await original<typeof import("../../internals/glass/glass-engine.js")>()),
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

const slots = { default: "<span>Save</span>" };

/** Forced colours on, reduced motion off. */
function setForcedColors(): void {
	window.matchMedia = ((query: string) => ({
		matches: query.includes("forced-colors"),
		media: query,
		addEventListener: () => {},
		removeEventListener: () => {},
	})) as unknown as typeof window.matchMedia;
}

function deferred() {
	let resolve!: () => void;
	let reject!: (e: unknown) => void;
	const promise = new Promise<void>((a, b) => {
		resolve = a;
		reject = b;
	});
	return { promise, resolve, reject };
}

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

	it("puts the host, canvas, button and an empty status region in server markup", async () => {
		const html = await renderToString(createSSRApp(SmokedActionButton));
		expect(html).toContain("fancy-smoked-action");
		expect(html).toContain("data-glass-host");
		expect(html).toContain("<canvas");
		expect(html).toContain('aria-hidden="true"');
		expect(html).toMatch(/<button[^>]*type="button"/);
		expect(html).toContain('role="status"');
		expect(html).toContain('data-state="idle"');
		expect(html).not.toContain('data-glass="on"');
		expect(html).not.toContain("aria-busy");
		expect(await renderToString(createSSRApp(SmokedActionButton))).toBe(html);
	});

	it("renders a native button named by its label, a canvas and a status region outside it", () => {
		const { getByRole, container } = render(SmokedActionButton, { slots });
		const button = getByRole("button", { name: "Save" });
		expect(button.getAttribute("type")).toBe("button");
		const host = container.querySelector(".fancy-smoked-action")!;
		expect(host.hasAttribute("data-glass-host")).toBe(true);
		expect(host.querySelector("canvas")!.getAttribute("aria-hidden")).toBe("true");
		const status = host.querySelector('[role="status"]')!;
		expect(button.contains(status)).toBe(false);
		expect(status.textContent).toBe("");
	});

	it("keeps the CSS fallback when the engine is unavailable", () => {
		attach.mockImplementation(() => null);
		const { container } = render(SmokedActionButton, { slots });
		expect(container.querySelector("[data-glass]")).toBeNull();
		expect(view.addShape).not.toHaveBeenCalled();
	});

	it("attaches one view on the outer element with the button as its body shape", () => {
		const { getByRole, container } = render(SmokedActionButton, {
			props: { glow: "cyan" },
			slots,
		});
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts.host).toBe(container.querySelector(".fancy-smoked-action"));
		expect(view.addShape).toHaveBeenCalledWith(
			getByRole("button"),
			expect.objectContaining({ kind: "body", glow: "cyan", press: true })
		);
	});

	it("updates the body shape when the glow prop changes", async () => {
		const { rerender } = render(SmokedActionButton, { slots });
		await rerender({ glow: "blue" });
		expect(shapes[0]!.update).toHaveBeenLastCalledWith(expect.objectContaining({ glow: "blue" }));
		expect(attach).toHaveBeenCalledTimes(1);
	});

	it("is busy while the action runs: aria-busy, focusable, further clicks ignored", async () => {
		const job = deferred();
		const onAction = vi.fn(() => job.promise);
		const onClick = vi.fn();
		const { getByRole, container } = render(SmokedActionButton, {
			props: { onAction, onClick, pendingLabel: "Saving" },
			slots,
		});
		const button = getByRole("button") as HTMLButtonElement;
		await fireEvent.click(button);
		expect(onAction).toHaveBeenCalledTimes(1);
		expect(onClick).toHaveBeenCalledTimes(1);
		expect(button.getAttribute("aria-busy")).toBe("true");
		expect(button.disabled).toBe(false);
		expect(button.getAttribute("data-state")).toBe("pending");
		expect(container.querySelector('[role="status"]')!.textContent).toBe("Saving");
		expect(getByRole("button", { name: "Saving" })).toBe(button);
		await fireEvent.click(button);
		expect(onAction).toHaveBeenCalledTimes(1);
		expect(onClick).toHaveBeenCalledTimes(1);
		job.resolve();
		await flushPromises();
		expect(button.hasAttribute("aria-busy")).toBe(false);
	});

	it("shows and announces success, then returns to idle after resetAfter", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const job = deferred();
		const { getByRole, container } = render(SmokedActionButton, {
			props: { onAction: () => job.promise, successLabel: "Saved", resetAfter: 900 },
			slots,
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
		await nextTick();
		expect(host.getAttribute("data-state")).toBe("idle");
		expect(getByRole("button", { name: "Save" })).toBeTruthy();
	});

	it("never stays pending: a rejection or a throw shows the error assertively", async () => {
		const job = deferred();
		const { getByRole, container, unmount } = render(SmokedActionButton, {
			props: { onAction: () => job.promise, errorLabel: "Offline" },
			slots,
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
				onAction: () => {
					throw new Error("sync");
				},
			},
			slots,
		});
		await fireEvent.click(thrown.getByRole("button"));
		await nextTick();
		expect(thrown.container.querySelector(".fancy-smoked-action")!.getAttribute("data-state")).toBe(
			"error"
		);
	});

	it("retries from the error state", async () => {
		const onAction = vi.fn(() => Promise.reject(new Error("x")));
		const { getByRole } = render(SmokedActionButton, { props: { onAction }, slots });
		await fireEvent.click(getByRole("button"));
		await flushPromises();
		await fireEvent.click(getByRole("button"));
		expect(onAction).toHaveBeenCalledTimes(2);
	});

	it("writes nothing after an unmount during pending", async () => {
		const job = deferred();
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const errors = vi.spyOn(console, "error").mockImplementation(() => {});
		const { getByRole, unmount } = render(SmokedActionButton, {
			props: { onAction: () => job.promise },
			slots,
		});
		await fireEvent.click(getByRole("button"));
		unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
		job.resolve();
		await flushPromises();
		expect(errors).not.toHaveBeenCalled();
		expect(warn).not.toHaveBeenCalled();
	});

	it("detaches a droplet shape, docks it, and melts it back before the outcome shows", async () => {
		setReducedMotion(false);
		const job = deferred();
		const { getByRole, container } = render(SmokedActionButton, {
			props: { onAction: () => job.promise },
			slots,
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
		await nextTick();
		expect(drop.remove).toHaveBeenCalled();
		expect(host.getAttribute("data-state")).toBe("success");
		expect(frames.length).toBe(0);
	});

	it("holds a still light on the glass instead of a droplet under reduced motion", async () => {
		const job = deferred();
		const { getByRole } = render(SmokedActionButton, {
			props: { onAction: () => job.promise },
			slots,
		});
		await fireEvent.click(getByRole("button"));
		await flushPromises();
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
			props: { onAction: () => job.promise },
			slots,
		});
		await flushPromises();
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

	it("lets a click while busy bubble to the consumer's ancestors, as the other ports do", async () => {
		const job = deferred();
		const onAction = vi.fn(() => job.promise);
		const outer = vi.fn();
		const { getByRole, container } = render(SmokedActionButton, {
			props: { onAction },
			slots,
		});
		container.addEventListener("click", outer);
		await fireEvent.click(getByRole("button"));
		await fireEvent.click(getByRole("button"));
		expect(onAction).toHaveBeenCalledTimes(1);
		expect(outer).toHaveBeenCalledTimes(2);
		job.resolve();
		await flushPromises();
	});

	it("is natively disabled and refuses a synthetic click", async () => {
		const onAction = vi.fn();
		const { getByRole } = render(SmokedActionButton, {
			props: { onAction, disabled: true },
			slots,
		});
		const button = getByRole("button") as HTMLButtonElement;
		expect(button.disabled).toBe(true);
		await fireEvent.click(button);
		expect(onAction).not.toHaveBeenCalled();
	});

	it("takes a custom icon slot and forwards native attributes to the button", () => {
		const { getByRole, container } = render(SmokedActionButton, {
			props: { class: "ms-2" },
			attrs: { "aria-label": "Send it", name: "go" },
			slots: { default: "Send", icon: () => h("svg", { "data-custom": "" }) },
		});
		const button = getByRole("button", { name: "Send it" });
		expect(button.getAttribute("name")).toBe("go");
		expect(container.querySelector(".fancy-smoked-action")!.classList.contains("ms-2")).toBe(true);
		expect(button.querySelector("[data-custom]")).toBeTruthy();
		expect(button.querySelector(".fancy-smoked-action-arrow")).toBeNull();
	});

	it("marks its own arrow for the right-to-left flip", () => {
		const { container } = render(SmokedActionButton, { slots });
		expect(container.querySelector(".fancy-smoked-action-icon > svg")!.classList).toContain(
			"fancy-smoked-action-arrow"
		);
	});

	it("forwards tone to the engine and keeps a fixed tone on the host", async () => {
		const { container, rerender } = render(SmokedActionButton, { props: {} });
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts.tone).toBe("auto");
		const host = container.querySelector("[data-glass-host]")!;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		await rerender({ tone: "day" });
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
	});
});
