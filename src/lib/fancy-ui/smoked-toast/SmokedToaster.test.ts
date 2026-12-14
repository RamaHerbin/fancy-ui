import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SmokedToaster from "./SmokedToaster.svelte";
import { smokedToast, smokedToastStore } from "./smoked-toast.svelte.js";

function makeShape() {
	return { update: vi.fn(), remove: vi.fn(), press: vi.fn(), release: vi.fn(), hover: vi.fn() };
}
let shapes: ReturnType<typeof makeShape>[] = [];
const view = {
	addShape: vi.fn((..._args: unknown[]) => {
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

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function settle() {
	await tick();
	await wait(0);
	await tick();
}

const toasts = () => Array.from(document.querySelectorAll<HTMLElement>("[data-smoked-toast]"));
const live = (kind: "polite" | "assertive") =>
	document.querySelector(`[aria-live="${kind}"]`)?.textContent?.trim() ?? "";

describe("SmokedToaster", () => {
	beforeEach(() => {
		shapes = [];
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.addShape.mockClear();
		view.update.mockClear();
		view.detach.mockClear();
	});

	afterEach(async () => {
		smokedToast.dismiss();
		cleanup();
		await wait(0);
	});

	it("shows a toast on one glass view and announces it politely", async () => {
		render(SmokedToaster);
		await settle();
		const id = smokedToast("Saved", { description: "All good" });
		await settle();
		expect(id).toMatch(/^smoked-toast-/);
		expect(toasts()).toHaveLength(1);
		expect(toasts()[0]!.textContent).toContain("Saved");
		expect(live("polite")).toBe("Saved. All good");
		expect(attach).toHaveBeenCalledTimes(1);
		expect(attach.mock.calls[0]![0]).toMatchObject({ backdrop: "page" });
		expect(view.addShape).toHaveBeenCalledTimes(1);
		expect(view.addShape.mock.calls[0]![1]).toMatchObject({ kind: "body", glow: "violet" });
		const host = document.querySelector(".fancy-smoked-toaster")!;
		expect(host.hasAttribute("data-glass-host")).toBe(true);
		expect(host.querySelector("canvas")!.getAttribute("aria-hidden")).toBe("true");
	});

	it("announces errors assertively and takes the variant hue", async () => {
		render(SmokedToaster);
		await settle();
		smokedToast.error("Failed");
		await settle();
		expect(live("assertive")).toBe("Failed");
		expect(view.addShape.mock.calls[0]![1]).toMatchObject({ glow: "#f0525f" });
	});

	it("the close button and Escape dismiss; focus moves to the next toast, never stolen on arrival", async () => {
		render(SmokedToaster);
		await settle();
		const before = document.activeElement;
		smokedToast("One");
		smokedToast("Two");
		await settle();
		expect(document.activeElement).toBe(before);
		const close = toasts()[1]!.querySelector<HTMLButtonElement>("[data-smoked-toast-close]")!;
		close.focus();
		await fireEvent.keyDown(close, { key: "Escape" });
		await settle();
		expect(smokedToastStore.items.map((x) => x.title)).toEqual(["One"]);
		expect(document.activeElement).toBe(toasts()[0]!.querySelector("[data-smoked-toast-close]"));
		await fireEvent.click(toasts()[0]!.querySelector("[data-smoked-toast-close]")!);
		expect(smokedToastStore.items).toHaveLength(0);
	});

	it("announces a toast whose text matches the previous one", async () => {
		render(SmokedToaster);
		await settle();
		smokedToast("Copied");
		await settle();
		const first = document.querySelector('[aria-live="polite"] span');
		expect(live("polite")).toBe("Copied");
		smokedToast("Copied");
		await settle();
		const second = document.querySelector('[aria-live="polite"] span');
		expect(live("polite")).toBe("Copied");
		// A new node: the region changes, so it is read again.
		expect(second).not.toBe(first);
	});

	it("does not announce again what a previous toaster read", async () => {
		const first = render(SmokedToaster);
		await settle();
		smokedToast("Published");
		await settle();
		expect(live("polite")).toBe("Published");
		first.unmount();
		await settle();
		render(SmokedToaster);
		await settle();
		expect(toasts()).toHaveLength(1);
		expect(live("polite")).toBe("");
	});

	it("a mouse close leaves focus alone; a keyboard close of the last toast returns focus", async () => {
		const outside = document.createElement("button");
		document.body.append(outside);
		render(SmokedToaster);
		await settle();
		smokedToast("One");
		smokedToast("Two");
		await settle();
		// Mouse: a click (detail 1) does not pull focus into the stack.
		outside.focus();
		await fireEvent.click(toasts()[1]!.querySelector("[data-smoked-toast-close]")!, { detail: 1 });
		await settle();
		expect(smokedToastStore.items.map((x) => x.title)).toEqual(["One"]);
		expect(document.activeElement).toBe(outside);
		// Keyboard: focus comes back to where it was before it entered the stack.
		const close = toasts()[0]!.querySelector<HTMLButtonElement>("[data-smoked-toast-close]")!;
		close.focus();
		await fireEvent.keyDown(close, { key: "Escape" });
		await settle();
		expect(smokedToastStore.items).toHaveLength(0);
		expect(document.activeElement).toBe(outside);
		outside.remove();
	});

	it("pauses the countdown while hovered or focused", async () => {
		render(SmokedToaster);
		await settle();
		smokedToast("Hold");
		await settle();
		const host = document.querySelector(".fancy-smoked-toaster")!;
		await fireEvent.pointerOver(toasts()[0]!);
		await settle();
		expect(smokedToastStore.paused).toBe(true);
		expect(host.getAttribute("data-expanded")).toBe("true");
		await fireEvent.pointerOut(toasts()[0]!, { relatedTarget: document.body });
		await settle();
		expect(smokedToastStore.paused).toBe(false);
	});

	it("runs the action and settles it once", async () => {
		render(SmokedToaster);
		await settle();
		const onClick = vi.fn();
		const onClose = vi.fn();
		smokedToast("Archived", { action: { label: "Undo", onClick }, onClose });
		await settle();
		await fireEvent.click(toasts()[0]!.querySelector(".fancy-smoked-toast-action")!);
		expect(onClick).toHaveBeenCalled();
		expect(onClose).toHaveBeenCalledWith("action");
		smokedToast.dismiss();
		expect(onClose).toHaveBeenCalledTimes(1);
	});

	it("turns a promise toast into its outcome and announces it again", async () => {
		render(SmokedToaster);
		await settle();
		let resolve!: (n: number) => void;
		const id = smokedToast.promise(new Promise<number>((r) => (resolve = r)), {
			loading: "Uploading",
			success: (n) => `${n} uploaded`,
			error: "Failed",
		});
		await settle();
		expect(toasts()[0]!.dataset.variant).toBe("loading");
		resolve(3);
		await settle();
		expect(smokedToastStore.items[0]).toMatchObject({
			id,
			title: "3 uploaded",
			variant: "success",
		});
		expect(toasts()[0]!.dataset.variant).toBe("success");
		expect(live("polite")).toBe("3 uploaded");
		expect(shapes[0]!.update).toHaveBeenCalledWith(expect.objectContaining({ glow: "green" }));
	});

	it("keeps the CSS fallback when the engine is absent", async () => {
		attach.mockImplementation(() => null);
		render(SmokedToaster);
		await settle();
		smokedToast("Plain");
		await settle();
		expect(toasts()).toHaveLength(1);
		expect(view.addShape).not.toHaveBeenCalled();
		expect(document.querySelector(".fancy-smoked-toaster")!.hasAttribute("data-glass")).toBe(false);
	});

	it("shows the stack in the toaster mounted last only", async () => {
		render(SmokedToaster);
		render(SmokedToaster, { props: { position: "top-left" } });
		await settle();
		smokedToast("Once");
		await settle();
		expect(toasts()).toHaveLength(1);
		expect(document.querySelectorAll(".fancy-smoked-toaster")).toHaveLength(1);
		expect(document.querySelector(".fancy-smoked-toaster")!.getAttribute("data-position")).toBe(
			"top-left"
		);
	});
});

describe("SmokedToaster tone", () => {
	beforeEach(() => {
		shapes = [];
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.update.mockClear();
	});

	afterEach(async () => {
		smokedToast.dismiss();
		cleanup();
		await wait(0);
	});

	it("forwards the tone to the engine and keeps a fixed tone on the host", async () => {
		const { rerender } = render(SmokedToaster);
		await settle();
		smokedToast("Saved");
		await settle();
		expect((attach.mock.calls[0]![0] as { tone: string }).tone).toBe("auto");
		const host = () => document.querySelector("[data-glass-host]")!;
		expect(host().hasAttribute("data-glass-tone")).toBe(false);
		await rerender({ tone: "day" });
		await settle();
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host().getAttribute("data-glass-tone")).toBe("day");
	});
});
