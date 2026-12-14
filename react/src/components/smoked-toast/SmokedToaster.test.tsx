import { StrictMode } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SmokedToaster } from "./SmokedToaster.js";
import { smokedToast, smokedToastStore } from "./smoked-toast.js";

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

vi.mock("../../internals/glass/glass-engine.js", async (original) => ({
	...(await original<typeof import("../../internals/glass/glass-engine.js")>()),
	attachGlass: (...args: unknown[]) => attach(...args),
}));

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function settle() {
	await act(async () => {
		await wait(0);
	});
	await act(async () => {
		await wait(0);
	});
}
/** Runs `fn` inside act: a toast call updates React state through the store. */
async function call<T>(fn: () => T): Promise<T> {
	let out!: T;
	await act(async () => {
		out = fn();
	});
	await settle();
	return out;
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
		await act(async () => {
			smokedToast.dismiss();
		});
		cleanup();
		await wait(0);
	});

	it("renders nothing on the server", async () => {
		const { renderToString } = await import("react-dom/server");
		const html = renderToString(<SmokedToaster />);
		expect(html).not.toContain("data-glass");
		expect(html).not.toContain("<canvas");
	});

	it("shows a toast on one glass view and announces it politely", async () => {
		render(<SmokedToaster />);
		await settle();
		const id = await call(() => smokedToast("Saved", { description: "All good" }));
		expect(id).toMatch(/^smoked-toast-/);
		expect(toasts()).toHaveLength(1);
		expect(toasts()[0]!.textContent).toContain("Saved");
		expect(live("polite")).toBe("Saved. All good");
		expect(attach).toHaveBeenCalledTimes(1);
		expect(attach.mock.calls[0]![0]).toMatchObject({ backdrop: "page", union: 8 });
		expect(view.addShape).toHaveBeenCalledTimes(1);
		expect(view.addShape.mock.calls[0]![1]).toMatchObject({
			kind: "body",
			glow: "violet",
			layoutFrequency: 2.6,
			layoutDamping: 0.74,
		});
		expect(view.addShape.mock.calls[0]![1]).toHaveProperty("rect");
		expect(view.addShape.mock.calls[0]![0]).toBe(toasts()[0]);
		const host = document.querySelector(".fancy-smoked-toaster")!;
		expect(host.hasAttribute("data-glass-host")).toBe(true);
		expect(host.querySelector("canvas")!.getAttribute("aria-hidden")).toBe("true");
		expect(host.querySelector("ol")!.getAttribute("aria-label")).toBe("Notifications");
	});

	it("announces errors assertively and takes the variant hue", async () => {
		render(<SmokedToaster />);
		await settle();
		await call(() => smokedToast.error("Failed"));
		expect(live("assertive")).toBe("Failed");
		expect(view.addShape.mock.calls[0]![1]).toMatchObject({ glow: "#f0525f" });
	});

	it("takes custom glows, a position, a label and a close label", async () => {
		render(
			<SmokedToaster
				position="top-center"
				label="Alerts"
				closeLabel="Close"
				glows={{ default: "amber" }}
			/>
		);
		await settle();
		await call(() => smokedToast("Hello"));
		const host = document.querySelector(".fancy-smoked-toaster")!;
		expect(host.getAttribute("data-position")).toBe("top-center");
		expect(host.querySelector("ol")!.getAttribute("aria-label")).toBe("Alerts");
		expect(host.querySelector("[data-smoked-toast-close]")!.getAttribute("aria-label")).toBe(
			"Close"
		);
		expect(view.addShape.mock.calls[0]![1]).toMatchObject({ glow: "amber" });
	});

	it("glasses a toast that was already showing when the toaster mounted", async () => {
		await act(async () => {
			smokedToast("Welcome");
		});
		render(<SmokedToaster />);
		await settle();
		expect(toasts()).toHaveLength(1);
		expect(view.addShape).toHaveBeenCalledTimes(1);
		expect(toasts()[0]!.hasAttribute("data-glass-overflow")).toBe(false);
	});

	it("glasses the stack when a second toaster takes over", async () => {
		render(<SmokedToaster />);
		const last = render(<SmokedToaster />);
		await settle();
		await call(() => smokedToast("Once"));
		view.addShape.mockClear();
		last.unmount();
		await settle();
		expect(toasts()).toHaveLength(1);
		expect(view.addShape).toHaveBeenCalledTimes(1);
		expect(toasts()[0]!.hasAttribute("data-glass-overflow")).toBe(false);
	});

	it("announces a toast whose text matches the previous one", async () => {
		render(<SmokedToaster />);
		await settle();
		await call(() => smokedToast("Copied"));
		const first = document.querySelector('[aria-live="polite"] span');
		expect(live("polite")).toBe("Copied");
		await call(() => smokedToast("Copied"));
		expect(live("polite")).toBe("Copied");
		// A new node: the region changes, so it is read again.
		expect(document.querySelector('[aria-live="polite"] span')).not.toBe(first);
	});

	it("does not announce again what a previous toaster read", async () => {
		const first = render(<SmokedToaster />);
		await settle();
		await call(() => smokedToast("Published"));
		expect(live("polite")).toBe("Published");
		first.unmount();
		await settle();
		render(<SmokedToaster />);
		await settle();
		expect(toasts()).toHaveLength(1);
		expect(live("polite")).toBe("");
	});

	it("a mouse close leaves focus alone; a keyboard close of the last toast returns focus", async () => {
		const outside = document.createElement("button");
		document.body.append(outside);
		render(<SmokedToaster />);
		await settle();
		await call(() => {
			smokedToast("One");
			smokedToast("Two");
		});
		outside.focus();
		await act(async () => {
			fireEvent.click(toasts()[1]!.querySelector("[data-smoked-toast-close]")!, { detail: 1 });
		});
		await settle();
		expect(smokedToastStore.items.map((x) => x.title)).toEqual(["One"]);
		expect(document.activeElement).toBe(outside);
		const close = toasts()[0]!.querySelector<HTMLButtonElement>("[data-smoked-toast-close]")!;
		await act(async () => {
			close.focus();
		});
		await act(async () => {
			fireEvent.keyDown(close, { key: "Escape" });
		});
		await settle();
		expect(smokedToastStore.items).toHaveLength(0);
		expect(document.activeElement).toBe(outside);
		outside.remove();
	});

	it("the close button and Escape dismiss; focus moves to the next toast, never stolen on arrival", async () => {
		render(<SmokedToaster />);
		await settle();
		const before = document.activeElement;
		await call(() => {
			smokedToast("One");
			smokedToast("Two");
		});
		expect(document.activeElement).toBe(before);
		const close = toasts()[1]!.querySelector<HTMLButtonElement>("[data-smoked-toast-close]")!;
		await act(async () => {
			close.focus();
		});
		await act(async () => {
			fireEvent.keyDown(close, { key: "Escape" });
		});
		await settle();
		expect(smokedToastStore.items.map((x) => x.title)).toEqual(["One"]);
		expect(document.activeElement).toBe(toasts()[0]!.querySelector("[data-smoked-toast-close]"));
		await act(async () => {
			fireEvent.click(toasts()[0]!.querySelector("[data-smoked-toast-close]")!);
		});
		expect(smokedToastStore.items).toHaveLength(0);
	});

	it("pauses the countdown while hovered or focused", async () => {
		render(<SmokedToaster />);
		await settle();
		await call(() => smokedToast("Hold"));
		const host = document.querySelector(".fancy-smoked-toaster")!;
		await act(async () => {
			fireEvent.pointerOver(toasts()[0]!);
		});
		await settle();
		expect(smokedToastStore.paused).toBe(true);
		expect(host.getAttribute("data-expanded")).toBe("true");
		await act(async () => {
			fireEvent.pointerOut(toasts()[0]!, { relatedTarget: document.body });
		});
		await settle();
		expect(smokedToastStore.paused).toBe(false);
		expect(host.getAttribute("data-expanded")).toBe("false");
	});

	it("runs the action and settles it once", async () => {
		render(<SmokedToaster />);
		await settle();
		const onClick = vi.fn();
		const onClose = vi.fn();
		await call(() => smokedToast("Archived", { action: { label: "Undo", onClick }, onClose }));
		await act(async () => {
			fireEvent.click(toasts()[0]!.querySelector(".fancy-smoked-toast-action")!);
		});
		expect(onClick).toHaveBeenCalled();
		expect(onClose).toHaveBeenCalledWith("action");
		await act(async () => {
			smokedToast.dismiss();
		});
		expect(onClose).toHaveBeenCalledTimes(1);
	});

	it("turns a promise toast into its outcome and announces it again", async () => {
		render(<SmokedToaster />);
		await settle();
		let resolve!: (n: number) => void;
		const id = await call(() =>
			smokedToast.promise(new Promise<number>((r) => (resolve = r)), {
				loading: "Uploading",
				success: (n) => `${n} uploaded`,
				error: "Failed",
			})
		);
		expect(toasts()[0]!.dataset.variant).toBe("loading");
		await call(() => resolve(3));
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
		render(<SmokedToaster />);
		await settle();
		await call(() => smokedToast("Plain"));
		expect(toasts()).toHaveLength(1);
		expect(view.addShape).not.toHaveBeenCalled();
		expect(document.querySelector(".fancy-smoked-toaster")!.hasAttribute("data-glass")).toBe(false);
	});

	it("shows the stack in the toaster mounted last only", async () => {
		render(<SmokedToaster />);
		render(<SmokedToaster position="top-left" />);
		await settle();
		await call(() => smokedToast("Once"));
		expect(toasts()).toHaveLength(1);
		expect(document.querySelectorAll(".fancy-smoked-toaster")).toHaveLength(1);
		expect(document.querySelector(".fancy-smoked-toaster")!.getAttribute("data-position")).toBe(
			"top-left"
		);
	});

	it("removes a dismissed toast's shape once it has left", async () => {
		render(<SmokedToaster />);
		await settle();
		const id = await call(() => smokedToast("Bye"));
		await call(() => smokedToast.dismiss(id));
		expect(toasts()[0]!.dataset.leaving).toBe("dismiss");
		await act(async () => {
			await wait(450);
		});
		expect(toasts()).toHaveLength(0);
		expect(shapes[0]!.remove).toHaveBeenCalled();
	});

	it("detaches on unmount and survives Strict Mode with one live view", async () => {
		const { unmount } = render(
			<StrictMode>
				<SmokedToaster />
			</StrictMode>
		);
		await settle();
		expect(attach.mock.calls.length - view.detach.mock.calls.length).toBe(1);
		unmount();
		expect(attach.mock.calls.length).toBe(view.detach.mock.calls.length);
	});

	it("passes the tone to the engine and the fixed tone to the host", async () => {
		const { rerender } = render(<SmokedToaster tone="auto" />);
		await settle();
		await call(() => smokedToast("Saved"));
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = document.querySelector<HTMLElement>("[data-glass-host]")!;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		rerender(<SmokedToaster tone="day" />);
		await settle();
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
	});
});
