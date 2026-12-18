import { StrictMode, useState } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SmokedPopover, SmokedPopoverContent, SmokedPopoverTrigger } from "./index.js";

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

function Harness(props: {
	open?: boolean;
	defaultOpen?: boolean;
	onOpenChange?: (open: boolean) => void;
	dismissible?: boolean;
	label?: string;
	glow?: string;
	tone?: "auto" | "night" | "day";
}) {
	const { label, ...root } = props;
	return (
		<>
			<button type="button" data-testid="outside">
				Outside
			</button>
			<SmokedPopover {...root}>
				<SmokedPopoverTrigger>Share</SmokedPopoverTrigger>
				<SmokedPopoverContent label={label}>
					<p>Panel text</p>
					<button type="button" data-testid="inner">
						Copy
					</button>
				</SmokedPopoverContent>
			</SmokedPopover>
		</>
	);
}

function q(container: HTMLElement) {
	const trigger = container.querySelector<HTMLButtonElement>(".fancy-smoked-popover-trigger")!;
	const panel = () => container.querySelector<HTMLElement>("[role=dialog]");
	const host = container.querySelector<HTMLElement>("[data-glass-host]")!;
	return { trigger, panel, host };
}

describe("SmokedPopover", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.addShape.mockClear();
		view.detach.mockClear();
		view.update.mockClear();
		setReducedMotion(true);
	});
	afterEach(() => cleanup());

	it("renders the canvas and a closed trigger in SSR markup, before any effect", async () => {
		const { renderToString } = await import("react-dom/server");
		const html = renderToString(<Harness />);
		expect(html).toContain('aria-haspopup="dialog"');
		expect(html).toContain('aria-expanded="false"');
		expect(html).toContain('aria-hidden="true"');
		expect(html).toContain("data-glass-canvas");
		expect(html).not.toContain('role="dialog"');
		expect(html).not.toContain("data-glass=");
		expect(renderToString(<Harness />)).toBe(html);
	});

	it("renders a closed disclosure trigger and a decorative canvas", () => {
		const { container } = render(<Harness />);
		const { trigger, panel, host } = q(container);
		expect(trigger.getAttribute("aria-haspopup")).toBe("dialog");
		expect(trigger.getAttribute("aria-expanded")).toBe("false");
		expect(trigger.hasAttribute("aria-controls")).toBe(false);
		expect(panel()).toBeNull();
		const canvas = host.querySelector("canvas")!;
		expect(canvas.getAttribute("aria-hidden")).toBe("true");
		expect(canvas.hasAttribute("data-glass-canvas")).toBe(true);
		// The trigger is the view's first body; the engine gets the union for the gap.
		expect((view.addShape.mock.calls[0]![1] as { kind: string }).kind).toBe("body");
		expect((attach.mock.calls[0]![0] as { union: number }).union).toBe(12);
		expect((attach.mock.calls[0]![0] as { host: unknown }).host).toBe(host);
	});

	it("opens a labelled dialog in place, moves focus in", async () => {
		const onOpenChange = vi.fn();
		const { container } = render(<Harness onOpenChange={onOpenChange} />);
		const { trigger, panel, host } = q(container);
		await act(async () => {
			fireEvent.click(trigger);
		});
		expect(onOpenChange).toHaveBeenCalledWith(true);
		expect(trigger.getAttribute("aria-expanded")).toBe("true");
		const dialog = panel()!;
		expect(dialog).not.toBeNull();
		expect(host.contains(dialog)).toBe(true); // not portalled
		expect(trigger.getAttribute("aria-controls")).toBe(dialog.id);
		expect(dialog.getAttribute("aria-labelledby")).toBe(trigger.id);
		expect(dialog.contains(document.activeElement)).toBe(true);
	});

	it("names the dialog with label when given", async () => {
		const { container } = render(<Harness label="Share settings" />);
		await act(async () => {
			fireEvent.click(q(container).trigger);
		});
		const dialog = q(container).panel()!;
		expect(dialog.getAttribute("aria-label")).toBe("Share settings");
		expect(dialog.hasAttribute("aria-labelledby")).toBe(false);
	});

	it("closes on Escape and gives focus back to the trigger", async () => {
		const { container } = render(<Harness />);
		const { trigger, panel } = q(container);
		await act(async () => {
			fireEvent.click(trigger);
		});
		await act(async () => {
			fireEvent.keyDown(document.activeElement!, { key: "Escape" });
		});
		expect(panel()).toBeNull();
		expect(document.activeElement).toBe(trigger);
	});

	it("closes on a press outside, but not on a press inside", async () => {
		const { container, getByTestId } = render(<Harness />);
		const { trigger, panel } = q(container);
		await act(async () => {
			fireEvent.click(trigger);
		});
		await act(async () => {
			fireEvent.pointerDown(getByTestId("inner"));
		});
		expect(panel()).not.toBeNull();
		await act(async () => {
			fireEvent.pointerDown(getByTestId("outside"));
		});
		expect(panel()).toBeNull();
	});

	it("ignores Escape and outside presses when not dismissible", async () => {
		const { container, getByTestId } = render(<Harness dismissible={false} />);
		const { trigger, panel } = q(container);
		await act(async () => {
			fireEvent.click(trigger);
		});
		await act(async () => {
			fireEvent.keyDown(document.activeElement!, { key: "Escape" });
			fireEvent.pointerDown(getByTestId("outside"));
		});
		expect(panel()).not.toBeNull();
		await act(async () => {
			fireEvent.click(trigger);
		});
		expect(panel()).toBeNull();
	});

	it("follows a controlled open written from outside", async () => {
		const { container, rerender } = render(<Harness open />);
		expect(q(container).panel()).not.toBeNull();
		rerender(<Harness open={false} />);
		expect(q(container).panel()).toBeNull();
	});

	it("holds its own open state when uncontrolled, starting from defaultOpen", async () => {
		const { container } = render(<Harness defaultOpen />);
		expect(q(container).panel()).not.toBeNull();
		await act(async () => {
			fireEvent.click(q(container).trigger);
		});
		expect(q(container).panel()).toBeNull();
	});

	it("keeps a controlled open until the parent writes it", async () => {
		function Controlled() {
			const [open, setOpen] = useState(false);
			return <Harness open={open} onOpenChange={setOpen} />;
		}
		const { container } = render(<Controlled />);
		await act(async () => {
			fireEvent.click(q(container).trigger);
		});
		expect(q(container).panel()).not.toBeNull();
	});

	it("pushes a glow change to the engine without rebuilding the view", async () => {
		const { container, rerender } = render(<Harness glow="cyan" />);
		await act(async () => {
			fireEvent.click(q(container).trigger);
		});
		rerender(<Harness glow="amber" />);
		expect(attach).toHaveBeenCalledTimes(1);
		// The trigger's body: the last shape added on the trigger element.
		const at = view.addShape.mock.calls.map((c) => c[0]).lastIndexOf(q(container).trigger);
		const shape = view.addShape.mock.results[at]!.value as ReturnType<typeof makeShape>;
		expect(shape.update).toHaveBeenCalledWith(expect.objectContaining({ glow: "amber" }));
	});

	it("keeps the CSS fallback when the engine is absent", () => {
		attach.mockImplementation(() => null);
		const { container } = render(<Harness />);
		expect(q(container).host.hasAttribute("data-glass")).toBe(false);
		expect(view.addShape).not.toHaveBeenCalled();
	});

	it("detaches on unmount", () => {
		const { unmount } = render(<Harness />);
		unmount();
		expect(view.detach).toHaveBeenCalled();
	});

	it("ends Strict Mode's double mount with exactly one live view", () => {
		render(
			<StrictMode>
				<Harness />
			</StrictMode>
		);
		expect(view.detach.mock.calls.length).toBe(attach.mock.calls.length - 1);
	});

	it("passes the tone to the engine and the fixed tone to the host", () => {
		const { container, rerender } = render(<Harness tone={"auto"} />);
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = container.querySelector("[data-glass-host]") as HTMLElement;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		rerender(<Harness tone={"day"} />);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
		rerender(<Harness tone={"night"} />);
		expect(host.getAttribute("data-glass-tone")).toBe("night");
	});
});
