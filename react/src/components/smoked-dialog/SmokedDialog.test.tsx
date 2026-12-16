import { StrictMode, createRef } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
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
		addListener: () => {},
		removeListener: () => {},
	})) as unknown as typeof window.matchMedia;
}

interface HarnessProps {
	open?: boolean;
	defaultOpen?: boolean;
	alert?: boolean;
	dismissible?: boolean;
	titled?: boolean;
	keepOpen?: boolean;
	onOpenChange?: (open: boolean) => void;
	tone?: "auto" | "night" | "day";
}

function Harness({ titled = true, keepOpen = false, tone, ...root }: HarnessProps) {
	return (
		<SmokedDialog {...root}>
			<SmokedDialogTrigger>Open</SmokedDialogTrigger>
			<SmokedDialogContent tone={tone}>
				{titled ? (
					<>
						<SmokedDialogTitle>Delete the board?</SmokedDialogTitle>
						<SmokedDialogDescription>Cards and notes go with it.</SmokedDialogDescription>
					</>
				) : null}
				<SmokedDialogClose destructive onClick={(e) => keepOpen && e.preventDefault()}>
					Delete
				</SmokedDialogClose>
				<SmokedDialogClose>Keep it</SmokedDialogClose>
			</SmokedDialogContent>
		</SmokedDialog>
	);
}

const dialog = () => document.querySelector<HTMLElement>("[role=dialog], [role=alertdialog]");
const trigger = () => document.querySelector<HTMLButtonElement>("[aria-haspopup=dialog]")!;
const button = (text: string) =>
	[...(dialog()?.querySelectorAll("button") ?? [])].find((b) => b.textContent?.trim() === text)!;

function pressEscape() {
	fireEvent.keyDown(document, { key: "Escape" });
}

function pointerDownOn(target: HTMLElement) {
	fireEvent.pointerDown(target);
}

function openIt() {
	fireEvent.click(trigger());
}

describe("SmokedDialog", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.addShape.mockClear();
		view.detach.mockClear();
		setReducedMotion(true);
		// The scroll lock restores the scroll position; jsdom has no `scrollTo`.
		window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
	});

	afterEach(() => {
		cleanup();
		document.body.innerHTML = "";
	});

	it("renders the trigger only, without the engine, in SSR markup", async () => {
		const { renderToString } = await import("react-dom/server");
		const html = renderToString(<Harness />);
		expect(html).toContain('aria-haspopup="dialog"');
		expect(html).toContain('aria-expanded="false"');
		expect(html).not.toContain('role="dialog"');
		expect(html).not.toContain('data-glass="on"');
	});

	it("renders only the trigger while closed", () => {
		render(<Harness />);
		expect(dialog()).toBeNull();
		expect(trigger().getAttribute("aria-expanded")).toBe("false");
		expect(trigger().hasAttribute("aria-controls")).toBe(false);
	});

	it("opens a labelled, described modal pane over a scrim, focus inside", () => {
		const onOpenChange = vi.fn();
		render(<Harness onOpenChange={onOpenChange} />);
		openIt();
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
		expect(onOpenChange).toHaveBeenCalledTimes(1);
		expect(onOpenChange).toHaveBeenCalledWith(true);
	});

	it("closes on Escape and returns focus to the trigger", () => {
		const onOpenChange = vi.fn();
		render(<Harness onOpenChange={onOpenChange} />);
		trigger().focus();
		openIt();
		pressEscape();
		expect(dialog()).toBeNull();
		expect(onOpenChange).toHaveBeenLastCalledWith(false);
		expect(document.activeElement).toBe(trigger());
	});

	it("closes on an outside press, unless it is not dismissible", () => {
		render(<Harness />);
		openIt();
		pointerDownOn(document.querySelector<HTMLElement>(".fancy-smoked-dialog-scrim")!);
		expect(dialog()).toBeNull();
		cleanup();
		document.body.innerHTML = "";
		render(<Harness dismissible={false} />);
		openIt();
		pointerDownOn(document.querySelector<HTMLElement>(".fancy-smoked-dialog-scrim")!);
		pressEscape();
		expect(dialog()).not.toBeNull();
	});

	it("closes from a Close, unless its handler prevents it", () => {
		render(<Harness keepOpen />);
		openIt();
		fireEvent.click(button("Delete"));
		expect(dialog()).not.toBeNull();
		fireEvent.click(button("Keep it"));
		expect(dialog()).toBeNull();
	});

	it("alert: alertdialog role, focus on the least destructive action, no outside dismiss", () => {
		render(<Harness alert dismissible={false} />);
		openIt();
		const d = dialog()!;
		expect(d.getAttribute("role")).toBe("alertdialog");
		expect(document.activeElement).toBe(button("Keep it"));
		expect(button("Delete").hasAttribute("data-destructive")).toBe(true);
		pointerDownOn(document.querySelector<HTMLElement>(".fancy-smoked-dialog-scrim")!);
		expect(dialog()).not.toBeNull();
		pressEscape();
		expect(dialog()).toBeNull();
	});

	it("points at no title or description that is not there", () => {
		render(<Harness titled={false} />);
		openIt();
		expect(dialog()!.hasAttribute("aria-labelledby")).toBe(false);
		expect(dialog()!.hasAttribute("aria-describedby")).toBe(false);
	});

	it("is controlled by `open` and starts from `defaultOpen`", () => {
		const onOpenChange = vi.fn();
		const { rerender } = render(<Harness open={false} onOpenChange={onOpenChange} />);
		openIt();
		expect(onOpenChange).toHaveBeenCalledWith(true);
		// Controlled: the parent has not opened it.
		expect(dialog()).toBeNull();
		rerender(<Harness open onOpenChange={onOpenChange} />);
		expect(dialog()).not.toBeNull();
		cleanup();
		document.body.innerHTML = "";
		render(<Harness defaultOpen />);
		expect(dialog()).not.toBeNull();
	});

	it("keeps reporting dismissals after a controlled parent refuses one", () => {
		const calls: boolean[] = [];
		render(<Harness open onOpenChange={(o) => calls.push(o)} />);
		pressEscape();
		expect(dialog()).not.toBeNull();
		pressEscape();
		expect(calls).toEqual([false, false]);
		openIt();
		expect(calls).toEqual([false, false]);
	});

	it("takes the dialog element as its ref and puts the class on the glass pane", () => {
		const ref = createRef<HTMLDivElement>();
		render(
			<SmokedDialog defaultOpen>
				<SmokedDialogContent ref={ref} className="max-w-sm" data-x="1">
					<SmokedDialogTitle>Hi</SmokedDialogTitle>
				</SmokedDialogContent>
			</SmokedDialog>
		);
		expect(ref.current).toBe(dialog());
		expect(ref.current!.getAttribute("data-x")).toBe("1");
		expect(document.querySelector(".fancy-smoked-dialog")!.classList.contains("max-w-sm")).toBe(
			true
		);
	});

	it("draws the pane as one glass body reading the page, detached on close", () => {
		render(<Harness />);
		openIt();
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
		// The pane and its two Close buttons each held a view.
		expect(view.detach.mock.calls.length).toBe(before + 3);
	});

	it("keeps the CSS fallback when the engine is unavailable", () => {
		attach.mockImplementation(() => null);
		render(<Harness />);
		openIt();
		expect(document.querySelector(".fancy-smoked-dialog")!.hasAttribute("data-glass")).toBe(false);
	});

	it("ends Strict Mode's double mount with one live pane view", () => {
		render(
			<StrictMode>
				<Harness defaultOpen />
			</StrictMode>
		);
		const paneAttaches = attach.mock.calls.filter((c) =>
			(c[0] as { host: HTMLElement }).host.classList.contains("fancy-smoked-dialog")
		).length;
		expect(paneAttaches).toBeGreaterThanOrEqual(1);
		expect(attach.mock.calls.length - view.detach.mock.calls.length).toBe(4);
	});

	it("throws a clear error for a part outside the root", () => {
		const spy = vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() => render(<SmokedDialogTitle>Orphan</SmokedDialogTitle>)).toThrow(
			/SmokedDialogTitle must be placed inside a SmokedDialog/
		);
		spy.mockRestore();
	});

	it("passes the tone to the pane's engine and the fixed tone to its host", () => {
		const { rerender } = render(<Harness tone="auto" />);
		openIt();
		const paneCall = () =>
			attach.mock.calls.find((c) =>
				(c[0] as { host: HTMLElement }).host.classList.contains("fancy-smoked-dialog")
			);
		expect(paneCall()![0]).toMatchObject({ tone: "auto" });
		const host = document.querySelector<HTMLElement>(".fancy-smoked-dialog")!;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		rerender(<Harness tone="day" />);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
	});
});
