import { cleanup, fireEvent, render } from "@testing-library/vue";
import { renderToString } from "vue/server-renderer";
import { createSSRApp, defineComponent, h, nextTick, type PropType } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	SmokedDialog,
	SmokedDialogClose,
	SmokedDialogContent,
	SmokedDialogDescription,
	SmokedDialogTitle,
	SmokedDialogTrigger,
} from "./index.js";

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

const Harness = defineComponent({
	props: {
		open: { type: Boolean, default: false },
		alert: { type: Boolean, default: false },
		dismissible: { type: Boolean, default: true },
		titled: { type: Boolean, default: true },
		keepOpen: { type: Boolean, default: false },
		tone: { type: String as PropType<"auto" | "night" | "day">, default: undefined },
		onOpenChange: Function as PropType<(open: boolean) => void>,
	},
	setup(props) {
		return () =>
			h(
				SmokedDialog,
				{
					open: props.open,
					alert: props.alert,
					dismissible: props.dismissible,
					onOpenChange: props.onOpenChange,
				},
				() => [
					h(SmokedDialogTrigger, null, () => "Open"),
					h(SmokedDialogContent, { tone: props.tone }, () => [
						...(props.titled
							? [
									h(SmokedDialogTitle, null, () => "Delete the board?"),
									h(SmokedDialogDescription, null, () => "Cards and notes go with it."),
								]
							: []),
						h(
							SmokedDialogClose,
							{
								destructive: true,
								onClick: (e: MouseEvent) => props.keepOpen && e.preventDefault(),
							},
							() => "Delete"
						),
						h(SmokedDialogClose, null, () => "Keep it"),
					]),
				]
			);
	},
});

const dialog = () => document.querySelector<HTMLElement>("[role=dialog], [role=alertdialog]");
const trigger = () => document.querySelector<HTMLButtonElement>("[aria-haspopup=dialog]")!;
const button = (text: string) =>
	[...(dialog()?.querySelectorAll("button") ?? [])].find((b) => b.textContent?.trim() === text)!;

async function pressEscape() {
	document.dispatchEvent(
		new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })
	);
	await nextTick();
}

async function pointerDownOn(target: HTMLElement) {
	// This package's jsdom does not implement PointerEvent; a MouseEvent of the
	// same name is what the dismiss layer listens for.
	const PointerDown = typeof PointerEvent !== "undefined" ? PointerEvent : MouseEvent;
	target.dispatchEvent(new PointerDown("pointerdown", { bubbles: true, cancelable: true }));
	await nextTick();
}

async function openIt() {
	await fireEvent.click(trigger());
	await nextTick();
	await nextTick();
}

describe("SmokedDialog", () => {
	beforeEach(() => {
		window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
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

	it("renders only the trigger while closed, and only the trigger in server markup", async () => {
		render(Harness);
		expect(dialog()).toBeNull();
		expect(trigger().getAttribute("aria-expanded")).toBe("false");
		expect(trigger().hasAttribute("aria-controls")).toBe(false);
		const html = await renderToString(createSSRApp({ render: () => h(Harness) }));
		expect(html).toContain('aria-haspopup="dialog"');
		expect(html).toContain('aria-expanded="false"');
		expect(html).not.toContain('role="dialog"');
		expect(html).not.toContain('data-glass="on"');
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
		await pressEscape();
		await nextTick();
		expect(dialog()).toBeNull();
		expect(onOpenChange).toHaveBeenLastCalledWith(false);
		expect(document.activeElement).toBe(trigger());
	});

	it("closes on an outside press, unless it is not dismissible", async () => {
		render(Harness);
		await openIt();
		await pointerDownOn(document.querySelector<HTMLElement>(".fancy-smoked-dialog-scrim")!);
		await nextTick();
		expect(dialog()).toBeNull();
		cleanup();
		document.body.innerHTML = "";
		render(Harness, { props: { dismissible: false } });
		await openIt();
		await pointerDownOn(document.querySelector<HTMLElement>(".fancy-smoked-dialog-scrim")!);
		await pressEscape();
		await nextTick();
		expect(dialog()).not.toBeNull();
	});

	it("closes from a Close, unless its handler prevents it", async () => {
		render(Harness, { props: { keepOpen: true } });
		await openIt();
		await fireEvent.click(button("Delete"));
		await nextTick();
		expect(dialog()).not.toBeNull();
		await fireEvent.click(button("Keep it"));
		await nextTick();
		await nextTick();
		expect(dialog()).toBeNull();
	});

	it("alert: alertdialog role, focus on the least destructive action, no outside dismiss", async () => {
		render(Harness, { props: { alert: true, dismissible: false } });
		await openIt();
		const d = dialog()!;
		expect(d.getAttribute("role")).toBe("alertdialog");
		expect(document.activeElement).toBe(button("Keep it"));
		expect(button("Delete").hasAttribute("data-destructive")).toBe(true);
		await pointerDownOn(document.querySelector<HTMLElement>(".fancy-smoked-dialog-scrim")!);
		await nextTick();
		expect(dialog()).not.toBeNull();
		await pressEscape();
		await nextTick();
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
					(c[1] as { kind: string }).kind === "body"
			)
		).toBe(true);
		const before = view.detach.mock.calls.length;
		await pressEscape();
		await nextTick();
		// The pane and its two Close buttons each held a view.
		expect(view.detach.mock.calls.length).toBe(before + 3);
	});

	it("keeps the CSS fallback when the engine is unavailable", async () => {
		attach.mockImplementation(() => null);
		render(Harness);
		await openIt();
		expect(document.querySelector(".fancy-smoked-dialog")!.hasAttribute("data-glass")).toBe(false);
	});

	it("passes a backdrop change on to the engine", async () => {
		const Wrapper = defineComponent({
			props: { backdrop: { type: String, default: "page" } },
			setup(props) {
				return () =>
					h(SmokedDialog, { open: true }, () =>
						h(SmokedDialogContent, { backdrop: props.backdrop as "page" | "none" }, () => "Body")
					);
			},
		});
		const { rerender } = render(Wrapper);
		await nextTick();
		view.update.mockClear();
		await rerender({ backdrop: "none" });
		await nextTick();
		expect(view.update).toHaveBeenCalledWith(expect.objectContaining({ backdrop: "none" }));
	});

	it("hands the engine tone auto by default and leaves the pane untagged", async () => {
		render(Harness, { props: { open: true } });
		await nextTick();
		await nextTick();
		expect((attach.mock.calls.at(-1)![0] as { tone: string }).tone).toBe("auto");
		expect(document.querySelector(".fancy-smoked-dialog")!.hasAttribute("data-glass-tone")).toBe(
			false
		);
	});

	it("forwards a fixed tone to the engine and puts it on the pane", async () => {
		render(Harness, { props: { open: true, tone: "night" } });
		await nextTick();
		await nextTick();
		expect((attach.mock.calls.at(-1)![0] as { tone: string }).tone).toBe("night");
		expect(document.querySelector(".fancy-smoked-dialog")!.getAttribute("data-glass-tone")).toBe(
			"night"
		);
	});
});
