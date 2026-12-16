import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { flushSync, tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Harness from "./SmokedDialogHarness.test.svelte";

function makeShape() {
	return { update: vi.fn(), remove: vi.fn(), press: vi.fn(), release: vi.fn(), hover: vi.fn() };
}
const view = {
	addShape: vi.fn((..._args: unknown[]) => makeShape()),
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

const dialog = () => document.querySelector<HTMLElement>("[role=dialog], [role=alertdialog]");
const trigger = () => document.querySelector<HTMLButtonElement>("[aria-haspopup=dialog]")!;
const button = (text: string) =>
	[...(dialog()?.querySelectorAll("button") ?? [])].find((b) => b.textContent?.trim() === text)!;

function pressEscape() {
	document.dispatchEvent(
		new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })
	);
	flushSync();
}

function pointerDownOn(target: HTMLElement) {
	target.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true }));
	flushSync();
}

async function openIt() {
	await fireEvent.click(trigger());
	flushSync();
	await tick();
}

describe("SmokedDialog", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.addShape.mockClear();
		view.detach.mockClear();
		setReducedMotion(true);
	});

	afterEach(() => {
		cleanup();
		document.body.innerHTML = "";
	});

	it("renders only the trigger while closed", () => {
		render(Harness);
		expect(dialog()).toBeNull();
		expect(trigger().getAttribute("aria-expanded")).toBe("false");
		expect(trigger().hasAttribute("aria-controls")).toBe(false);
	});

	it("opens a labelled, described modal pane over a scrim, focus inside", async () => {
		const onOpenChange = vi.fn();
		render(Harness, { props: { onOpenChange } });
		await openIt();
		const d = dialog()!;
		expect(d.getAttribute("role")).toBe("dialog");
		expect(d.getAttribute("aria-modal")).toBe("true");
		expect(document.getElementById(d.getAttribute("aria-labelledby")!)!.textContent).toContain(
			"Delete the board?"
		);
		expect(document.getElementById(d.getAttribute("aria-describedby")!)!.textContent).toContain(
			"Cards and notes"
		);
		expect(trigger().getAttribute("aria-expanded")).toBe("true");
		expect(trigger().getAttribute("aria-controls")).toBe(d.id);
		expect(d.parentElement).toBe(document.body);
		expect(document.querySelector(".fancy-smoked-dialog-scrim")).not.toBeNull();
		expect(d.querySelector("canvas")!.getAttribute("aria-hidden")).toBe("true");
		expect(d.contains(document.activeElement)).toBe(true);
		expect(onOpenChange).toHaveBeenCalledWith(true);
	});

	it("closes on Escape and returns focus to the trigger", async () => {
		const onOpenChange = vi.fn();
		render(Harness, { props: { onOpenChange } });
		trigger().focus();
		await openIt();
		pressEscape();
		await tick();
		expect(dialog()).toBeNull();
		expect(onOpenChange).toHaveBeenLastCalledWith(false);
		expect(document.activeElement).toBe(trigger());
	});

	it("closes on an outside press, unless it is not dismissible", async () => {
		render(Harness);
		await openIt();
		pointerDownOn(document.querySelector<HTMLElement>(".fancy-smoked-dialog-scrim")!);
		await tick();
		expect(dialog()).toBeNull();
		cleanup();
		document.body.innerHTML = "";
		render(Harness, { props: { dismissible: false } });
		await openIt();
		pointerDownOn(document.querySelector<HTMLElement>(".fancy-smoked-dialog-scrim")!);
		pressEscape();
		await tick();
		expect(dialog()).not.toBeNull();
	});

	it("closes from a Close, unless its handler prevents it", async () => {
		render(Harness, { props: { keepOpen: true } });
		await openIt();
		await fireEvent.click(button("Delete"));
		flushSync();
		expect(dialog()).not.toBeNull();
		await fireEvent.click(button("Keep it"));
		flushSync();
		await tick();
		expect(dialog()).toBeNull();
	});

	it("alert: alertdialog role, focus on the least destructive action, no outside dismiss", async () => {
		render(Harness, { props: { alert: true, dismissible: false } });
		await openIt();
		const d = dialog()!;
		expect(d.getAttribute("role")).toBe("alertdialog");
		expect(document.activeElement).toBe(button("Keep it"));
		expect(button("Delete").hasAttribute("data-destructive")).toBe(true);
		pointerDownOn(document.querySelector<HTMLElement>(".fancy-smoked-dialog-scrim")!);
		await tick();
		expect(dialog()).not.toBeNull();
		pressEscape();
		await tick();
		expect(dialog()).toBeNull();
	});

	it("points at no title or description that is not there", async () => {
		render(Harness, { props: { titled: false } });
		await openIt();
		expect(dialog()!.hasAttribute("aria-labelledby")).toBe(false);
		expect(dialog()!.hasAttribute("aria-describedby")).toBe(false);
	});

	it("draws the pane as one glass body reading the page, detached on close", async () => {
		render(Harness);
		await openIt();
		const paneCall = attach.mock.calls.find((c) =>
			(c[0] as { host: HTMLElement }).host.classList.contains("fancy-smoked-dialog")
		);
		expect(paneCall).toBeDefined();
		expect((paneCall![0] as { backdrop: string }).backdrop).toBe("page");
		expect(
			view.addShape.mock.calls.some(
				(c) =>
					(c[0] as HTMLElement).classList?.contains("fancy-smoked-dialog") &&
					(c[1] as { kind: string; swell: boolean }).kind === "body"
			)
		).toBe(true);
		const before = view.detach.mock.calls.length;
		pressEscape();
		await tick();
		// The pane and its two Close buttons each held a view.
		expect(view.detach.mock.calls.length).toBe(before + 3);
	});

	it("keeps the CSS fallback when the engine is unavailable", async () => {
		attach.mockImplementation(() => null);
		render(Harness);
		await openIt();
		expect(document.querySelector(".fancy-smoked-dialog")!.hasAttribute("data-glass")).toBe(false);
	});
});

describe("SmokedDialog tone", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.update.mockClear();
		setReducedMotion(true);
	});

	afterEach(() => {
		cleanup();
		document.body.innerHTML = "";
	});

	it("passes the tone to the pane's engine and the fixed tone to its host", async () => {
		const { rerender } = render(Harness, { props: { tone: "auto" } });
		await openIt();
		const paneCall = () =>
			attach.mock.calls.find((c) =>
				(c[0] as { host: HTMLElement }).host.classList.contains("fancy-smoked-dialog")
			);
		expect(paneCall()![0]).toMatchObject({ tone: "auto" });
		const host = document.querySelector<HTMLElement>(".fancy-smoked-dialog")!;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		await rerender({ tone: "day" });
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
	});
});
