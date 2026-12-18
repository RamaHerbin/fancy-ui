import { StrictMode } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SmokedGroup } from "./SmokedGroup.js";
import { SmokedGroupItem } from "./SmokedGroupItem.js";
import type { SmokedGroupProps } from "./SmokedGroup.js";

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

function Harness({
	count = 3,
	disabledIndex = -1,
	...props
}: { count?: number; disabledIndex?: number } & SmokedGroupProps) {
	return (
		<SmokedGroup label="Transport" {...props}>
			{Array.from({ length: count }, (_, i) => (
				<SmokedGroupItem key={i} disabled={i === disabledIndex}>
					Item {i}
				</SmokedGroupItem>
			))}
		</SmokedGroup>
	);
}

const items = (c: HTMLElement) =>
	Array.from(c.querySelectorAll<HTMLButtonElement>("[data-smoked-group-item]"));

describe("SmokedGroup", () => {
	beforeEach(() => {
		shapes = [];
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.addShape.mockClear();
		view.update.mockClear();
		view.detach.mockClear();
		setReducedMotion(false);
	});

	afterEach(() => {
		cleanup();
		vi.useRealTimers();
	});

	it("renders the group, one decorative canvas and real buttons in SSR markup", async () => {
		const { renderToString } = await import("react-dom/server");
		const html = renderToString(<Harness />);
		expect(html).toContain('role="group"');
		expect(html).toContain("data-glass-host");
		expect(html.match(/<canvas/g)).toHaveLength(1);
		expect(html).toContain('aria-hidden="true"');
		expect(html.match(/<button/g)).toHaveLength(3);
		expect(html).not.toContain("data-glass=");
		expect(renderToString(<Harness />)).toBe(html);
	});

	it("keeps a toolbar reachable by Tab in SSR markup", async () => {
		const { renderToString } = await import("react-dom/server");
		const html = renderToString(<Harness toolbar />);
		expect(html).toContain('role="toolbar"');
		expect(html).toMatch(/<button[^>]*tabindex="0"/i);
	});

	it("is a labelled group with one decorative canvas and every item a tab stop", () => {
		const { container } = render(<Harness />);
		const root = container.querySelector(".fancy-smoked-group")!;
		expect(root.getAttribute("role")).toBe("group");
		expect(root.getAttribute("aria-label")).toBe("Transport");
		expect(root.hasAttribute("aria-orientation")).toBe(false);
		expect(root.querySelectorAll("canvas")).toHaveLength(1);
		expect(root.querySelector("canvas")!.getAttribute("aria-hidden")).toBe("true");
		for (const b of items(container)) {
			expect(b.localName).toBe("button");
			expect(b.getAttribute("type")).toBe("button");
			expect(b.hasAttribute("tabindex")).toBe(false);
		}
	});

	it("attaches one view with a hard union and adds one shape per item", () => {
		const { container } = render(<Harness glow="cyan" />);
		expect(attach).toHaveBeenCalledTimes(1);
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		const root = container.querySelector(".fancy-smoked-group")!;
		expect(opts.host).toBe(root);
		expect(opts.inner).toBe(root.querySelector(".fancy-smoked-group-inner"));
		expect(opts.union).toBe(0);
		expect(view.addShape).toHaveBeenCalledTimes(3);
		const els = items(container);
		for (const [i, call] of view.addShape.mock.calls.entries()) {
			expect(call[0]).toBe(els[i]);
			expect(call[1]).toMatchObject({ kind: "body", glow: "cyan", press: true });
		}
		for (const s of shapes) {
			expect(s.update).toHaveBeenCalledWith(expect.objectContaining({ rect: expect.any(Object) }));
		}
	});

	it("uses the vertical default radius and the orientation data attribute", () => {
		const { container } = render(<Harness orientation="vertical" />);
		const root = container.querySelector(".fancy-smoked-group")!;
		expect(root.className).toContain("rounded-[22px]");
		expect(root.getAttribute("data-orientation")).toBe("vertical");
	});

	it("reads the corner radius again when the orientation changes", () => {
		const { rerender } = render(<Harness />);
		// The style prop is not an effect dependency: only the orientation change re-reads it.
		rerender(<Harness orientation="vertical" style={{ borderTopLeftRadius: "22px" }} />);
		for (const s of shapes) {
			expect(s.update).toHaveBeenLastCalledWith(expect.objectContaining({ radius: 22 }));
		}
	});

	it("lays the members out in visual order in a right-to-left row", () => {
		// "Item i" sits at x = 200 - 100 i: DOM item 0 is the rightmost box.
		const at = (el: HTMLElement) => /^Item (\d)$/.exec(el.textContent?.trim() ?? "")?.[1];
		const left = vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (
			this: HTMLElement
		) {
			const i = at(this);
			return i === undefined ? 0 : 200 - 100 * Number(i);
		});
		const width = vi
			.spyOn(HTMLElement.prototype, "offsetWidth", "get")
			.mockImplementation(function (this: HTMLElement) {
				return at(this) === undefined ? 300 : 100;
			});
		const height = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(44);
		try {
			render(<Harness style={{ borderTopLeftRadius: "22px" }} />);
			const rect = (s: (typeof shapes)[number]) =>
				s.update.mock.calls
					.map((c) => (c[0] as { rect?: unknown }).rect)
					.filter(Boolean)
					.at(-1);
			expect(rect(shapes[0]!)).toEqual({ x: 178, y: 0, width: 122, height: 44 });
			expect(rect(shapes[2]!)).toEqual({ x: 0, y: 0, width: 122, height: 44 });
		} finally {
			left.mockRestore();
			width.mockRestore();
			height.mockRestore();
		}
	});

	it("swells the whole body when the pointer enters any part of it", () => {
		const { container } = render(<Harness />);
		fireEvent.pointerOver(items(container)[1]!);
		for (const s of shapes) expect(s.hover).toHaveBeenLastCalledWith(true);
		fireEvent.pointerLeave(container.querySelector(".fancy-smoked-group")!);
		for (const s of shapes) expect(s.hover).toHaveBeenLastCalledWith(false);
	});

	it("relays a press across the other items, nearest first", () => {
		vi.useFakeTimers();
		const { container } = render(<Harness />);
		fireEvent.pointerDown(items(container)[0]!, { clientX: 5, clientY: 5 });
		expect(shapes[1]!.press).not.toHaveBeenCalled();
		act(() => {
			vi.advanceTimersByTime(80);
		});
		expect(shapes[1]!.press).toHaveBeenCalledTimes(1);
		expect(shapes[2]!.press).not.toHaveBeenCalled();
		act(() => {
			vi.advanceTimersByTime(80);
		});
		expect(shapes[2]!.press).toHaveBeenCalledTimes(1);
		act(() => {
			vi.advanceTimersByTime(200);
		});
		expect(shapes[1]!.release).toHaveBeenCalled();
		expect(shapes[2]!.release).toHaveBeenCalled();
	});

	it("relays a keyboard press too, and nothing under reduced motion", () => {
		vi.useFakeTimers();
		const { container } = render(<Harness />);
		fireEvent.keyDown(items(container)[2]!, { key: "Enter" });
		act(() => {
			vi.advanceTimersByTime(300);
		});
		expect(shapes[1]!.press).toHaveBeenCalled();
		cleanup();
		shapes = [];
		setReducedMotion(true);
		const second = render(<Harness />);
		fireEvent.pointerDown(items(second.container)[0]!);
		act(() => {
			vi.advanceTimersByTime(300);
		});
		for (const s of shapes.slice(1)) expect(s.press).not.toHaveBeenCalled();
	});

	it("clears pending relays on unmount", () => {
		vi.useFakeTimers();
		const { container, unmount } = render(<Harness />);
		fireEvent.pointerDown(items(container)[0]!, { clientX: 5, clientY: 5 });
		unmount();
		act(() => {
			vi.advanceTimersByTime(500);
		});
		expect(shapes[1]!.press).not.toHaveBeenCalled();
	});

	it("keeps a disabled item in the body but out of the press", () => {
		const { container } = render(<Harness disabledIndex={1} />);
		expect(items(container)[1]!.disabled).toBe(true);
		expect(view.addShape.mock.calls[1]![1]).toMatchObject({ press: false });
	});

	it("caps the glass at 8 items; the rest draw their own CSS glass and a dev warning is logged", () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const { container } = render(<Harness count={10} />);
		expect(view.addShape).toHaveBeenCalledTimes(8);
		const els = items(container);
		expect(els.filter((b) => b.hasAttribute("data-glass-overflow"))).toEqual(els.slice(8));
		expect(warn).toHaveBeenCalledTimes(1);
		expect(String(warn.mock.calls[0]![0])).toContain("[SmokedGroup]");
		warn.mockRestore();
	});

	it("removes the shape of an item that leaves and detaches on unmount", () => {
		const { rerender, unmount } = render(<Harness />);
		rerender(<Harness count={2} />);
		expect(shapes[2]!.remove).toHaveBeenCalledTimes(1);
		unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("keeps working as a plain group when the engine cannot start", () => {
		attach.mockImplementation(() => null);
		const { container } = render(<Harness />);
		expect(container.querySelector(".fancy-smoked-group")!.hasAttribute("data-glass")).toBe(false);
		expect(view.addShape).not.toHaveBeenCalled();
		expect(items(container)).toHaveLength(3);
	});

	it("forwards a backdrop change without re-attaching", () => {
		const img = document.createElement("img");
		const { rerender } = render(<Harness />);
		rerender(<Harness backdrop={img} />);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ backdrop: img }));
	});

	it("ends Strict Mode's double mount with exactly one live view", () => {
		const { unmount } = render(
			<StrictMode>
				<Harness />
			</StrictMode>
		);
		expect(attach.mock.calls.length - view.detach.mock.calls.length).toBe(1);
		unmount();
		expect(attach.mock.calls.length).toBe(view.detach.mock.calls.length);
	});

	describe("toolbar", () => {
		it("is a toolbar with an orientation and a single tab stop", () => {
			const { container } = render(<Harness toolbar orientation="vertical" />);
			const root = container.querySelector(".fancy-smoked-group")!;
			expect(root.getAttribute("role")).toBe("toolbar");
			expect(root.getAttribute("aria-orientation")).toBe("vertical");
			expect(items(container).map((b) => b.tabIndex)).toEqual([0, -1, -1]);
		});

		it("moves with the arrows, wraps, jumps with Home / End and skips disabled items", () => {
			const { container } = render(<Harness toolbar count={4} disabledIndex={2} />);
			const els = items(container);
			act(() => els[0]!.focus());
			fireEvent.keyDown(els[0]!, { key: "ArrowRight" });
			expect(document.activeElement).toBe(els[1]);
			fireEvent.keyDown(els[1]!, { key: "ArrowRight" });
			expect(document.activeElement).toBe(els[3]);
			fireEvent.keyDown(els[3]!, { key: "ArrowRight" });
			expect(document.activeElement).toBe(els[0]);
			fireEvent.keyDown(els[0]!, { key: "End" });
			expect(document.activeElement).toBe(els[3]);
			fireEvent.keyDown(els[3]!, { key: "Home" });
			expect(document.activeElement).toBe(els[0]);
			fireEvent.keyDown(els[0]!, { key: "ArrowLeft" });
			expect(document.activeElement).toBe(els[3]);
			expect(els.map((b) => b.tabIndex)).toEqual([-1, -1, -1, 0]);
		});

		it("ignores the cross-axis arrows and still calls the consumer's onKeyDown", () => {
			const onKeyDown = vi.fn();
			const { container } = render(<Harness toolbar onKeyDown={onKeyDown} />);
			const els = items(container);
			act(() => els[0]!.focus());
			fireEvent.keyDown(els[0]!, { key: "ArrowDown" });
			expect(document.activeElement).toBe(els[0]);
			expect(onKeyDown).toHaveBeenCalledTimes(1);
		});

		it("moves the tab stop off an item that becomes disabled", () => {
			const { container, rerender } = render(<Harness toolbar />);
			rerender(<Harness toolbar disabledIndex={0} />);
			expect(items(container).map((b) => b.tabIndex)).toEqual([-1, 0, -1]);
		});
	});

	it("renders an item outside a group as a plain button with its own CSS glass", () => {
		const { container } = render(<SmokedGroupItem>Solo</SmokedGroupItem>);
		const b = container.querySelector("button")!;
		expect(b.hasAttribute("data-glass-overflow")).toBe(true);
		expect(b.hasAttribute("tabindex")).toBe(false);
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
