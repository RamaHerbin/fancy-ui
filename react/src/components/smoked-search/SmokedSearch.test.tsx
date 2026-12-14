import { StrictMode, createRef, useState } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SmokedSearch } from "./SmokedSearch.js";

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

const items = [
	{ value: "lisbon", label: "Lisbon" },
	{ value: "lima", label: "Lima", disabled: true },
	{ value: "london", label: "London", description: "England" },
	{ value: "oslo", label: "Oslo" },
];

function q(container: HTMLElement) {
	const input = container.querySelector<HTMLInputElement>("[role=combobox]")!;
	const list = () => container.querySelector<HTMLElement>("[role=listbox]");
	const options = () => [...container.querySelectorAll<HTMLElement>("[role=option]")];
	const status = container.querySelector<HTMLElement>("[role=status]")!;
	return { input, list, options, status };
}

function type(input: HTMLInputElement, text: string) {
	fireEvent.focus(input);
	fireEvent.change(input, { target: { value: text } });
}

describe("SmokedSearch", () => {
	beforeEach(() => {
		shapes = [];
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.addShape.mockClear();
		view.update.mockClear();
		view.detach.mockClear();
		setReducedMotion(true);
		vi.useRealTimers();
	});

	afterEach(cleanup);

	it("renders a closed combobox and the decorative canvas in SSR markup", async () => {
		const { renderToString } = await import("react-dom/server");
		const html = renderToString(<SmokedSearch items={items} label="Find" />);
		expect(html).toContain('role="combobox"');
		expect(html).toContain('aria-expanded="false"');
		expect(html).toContain("data-glass-canvas");
		expect(html).toContain('aria-hidden="true"');
		expect(html).toContain('role="status"');
		expect(html).not.toContain('role="listbox"');
		expect(html).not.toContain('data-glass="on"');
	});

	it("is a closed combobox until a query matches", () => {
		const { container } = render(<SmokedSearch items={items} label="City" />);
		const { input, list } = q(container);
		expect(input.getAttribute("aria-expanded")).toBe("false");
		expect(input.getAttribute("aria-haspopup")).toBe("listbox");
		expect(input.getAttribute("aria-autocomplete")).toBe("list");
		expect(input.getAttribute("aria-label")).toBe("City");
		expect(input.hasAttribute("aria-controls")).toBe(false);
		expect(list()).toBeNull();
		fireEvent.focus(input);
		expect(list()).toBeNull();
	});

	it("pours out the matching results and announces their count", () => {
		const { container } = render(<SmokedSearch items={items} />);
		const { input, list, options, status } = q(container);
		type(input, "l");
		expect(input.getAttribute("aria-expanded")).toBe("true");
		expect(input.getAttribute("aria-controls")).toBe(list()!.id);
		expect(options().map((o) => o.textContent!.replace(/\s+/g, ""))).toEqual([
			"Lisbon",
			"Lima",
			"LondonEngland",
			"Oslo",
		]);
		expect(options()[1]!.getAttribute("aria-disabled")).toBe("true");
		expect(status.textContent).toBe("4 results");
		// Field, then panel: two bodies on the view.
		const kinds = view.addShape.mock.calls.map((c) => (c[1] as { kind: string }).kind);
		expect(kinds.slice(0, 2)).toEqual(["body", "body"]);
		// The panel's height follows the rows (40 + 40 + 56 + 40, plus 2 x 6 padding).
		expect(list()!.style.height).toBe("188px");
	});

	it("moves the active option with the arrows, skipping disabled ones", () => {
		const { container } = render(<SmokedSearch items={items} />);
		const { input, options } = q(container);
		type(input, "l");
		fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(input.getAttribute("aria-activedescendant")).toBe(options()[0]!.id);
		expect(options()[0]!.getAttribute("aria-selected")).toBe("true");
		fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(input.getAttribute("aria-activedescendant")).toBe(options()[2]!.id);
		fireEvent.keyDown(input, { key: "Home" });
		expect(input.getAttribute("aria-activedescendant")).toBe(options()[0]!.id);
		fireEvent.keyDown(input, { key: "End" });
		expect(input.getAttribute("aria-activedescendant")).toBe(options()[3]!.id);
		fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(input.getAttribute("aria-activedescendant")).toBe(options()[0]!.id);
	});

	it("selects with Enter: value, query, onSelect, then closes", () => {
		const onSelect = vi.fn();
		const { container } = render(<SmokedSearch items={items} onSelect={onSelect} />);
		const { input, list } = q(container);
		type(input, "lon");
		fireEvent.keyDown(input, { key: "ArrowDown" });
		const proceeded = fireEvent.keyDown(input, { key: "Enter" });
		expect(proceeded).toBe(false);
		expect(onSelect).toHaveBeenCalledWith(items[2]);
		expect(input.value).toBe("London");
		expect(input.getAttribute("aria-expanded")).toBe("false");
		expect(list()).toBeNull();
	});

	it("lets Enter submit the form when no option is active", () => {
		const { container } = render(<SmokedSearch items={items} name="q" />);
		const { input } = q(container);
		expect(input.name).toBe("q");
		type(input, "l");
		expect(fireEvent.keyDown(input, { key: "Enter" })).toBe(true);
	});

	it("selects on click without blurring the field", () => {
		const onSelect = vi.fn();
		const { container } = render(<SmokedSearch items={items} onSelect={onSelect} />);
		const { input, list, options } = q(container);
		type(input, "o");
		expect(fireEvent.mouseDown(options()[0]!)).toBe(false);
		fireEvent.click(options().find((o) => o.textContent!.includes("Oslo"))!);
		expect(onSelect).toHaveBeenCalledWith(items[3]);
		expect(list()).toBeNull();
	});

	it("marks the picked item selected, controlled or not", () => {
		const { container } = render(<SmokedSearch items={items} defaultValue="oslo" />);
		const { input, options } = q(container);
		type(input, "o");
		expect(options().filter((o) => o.hasAttribute("data-selected"))).toHaveLength(1);
		expect(options().find((o) => o.hasAttribute("data-selected"))!.textContent).toContain("Oslo");
		fireEvent.click(options().find((o) => o.textContent!.includes("London"))!);
		type(input, "l");
		expect(options().find((o) => o.hasAttribute("data-selected"))!.textContent).toContain("London");
	});

	it("Escape closes first, then clears", () => {
		const onQueryChange = vi.fn();
		const { container } = render(<SmokedSearch items={items} onQueryChange={onQueryChange} />);
		const { input, list } = q(container);
		type(input, "l");
		fireEvent.keyDown(input, { key: "Escape" });
		expect(list()).toBeNull();
		expect(input.value).toBe("l");
		fireEvent.keyDown(input, { key: "Escape" });
		expect(input.value).toBe("");
		expect(onQueryChange).toHaveBeenLastCalledWith("");
	});

	it("opens on ArrowDown with a blank query to browse everything", () => {
		const { container } = render(<SmokedSearch items={items} />);
		const { input, options } = q(container);
		fireEvent.focus(input);
		fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(options()).toHaveLength(4);
		expect(input.getAttribute("aria-activedescendant")).toBe(options()[0]!.id);
	});

	it("retracts and announces the empty text when nothing matches", () => {
		const { container } = render(<SmokedSearch items={items} emptyText="Nothing" />);
		const { input, list, status } = q(container);
		type(input, "zz");
		expect(list()).toBeNull();
		expect(status.textContent).toBe("Nothing");
		expect(container.querySelector(".fancy-smoked-search-empty")!.textContent).toBe("Nothing");
	});

	it("closes when focus leaves", () => {
		const { container } = render(<SmokedSearch items={items} />);
		const { input, list } = q(container);
		type(input, "l");
		fireEvent.blur(input);
		expect(list()).toBeNull();
		expect(input.getAttribute("aria-expanded")).toBe("false");
	});

	it("keeps the panel mounted, frozen and inert while the glass retracts", () => {
		vi.useFakeTimers();
		setReducedMotion(false);
		const { container } = render(<SmokedSearch items={items} />);
		const { input, list, options } = q(container);
		type(input, "l");
		expect(list()!.hasAttribute("inert")).toBe(false);
		fireEvent.keyDown(input, { key: "Escape" });
		expect(list()).not.toBeNull();
		expect(list()!.dataset.state).toBe("closing");
		expect(list()!.hasAttribute("inert")).toBe(true);
		expect(options()).toHaveLength(4);
		act(() => {
			vi.advanceTimersByTime(400);
		});
		expect(list()).toBeNull();
	});

	it("debounces the filtering", () => {
		vi.useFakeTimers();
		const { container } = render(<SmokedSearch items={items} debounceMs={200} />);
		const { input, list } = q(container);
		type(input, "l");
		expect(list()).toBeNull();
		act(() => {
			vi.advanceTimersByTime(200);
		});
		expect(list()).not.toBeNull();
	});

	it("uses a custom filter and marks the list busy while loading", () => {
		const { container } = render(<SmokedSearch items={items} filter={() => true} loading />);
		const { input, list, status } = q(container);
		type(input, "anything");
		expect(list()!.getAttribute("aria-busy")).toBe("true");
		expect(input.getAttribute("aria-busy")).toBe("true");
		expect(status.textContent).toBe("");
	});

	it("keeps the active row when a parent re-renders with a fresh items array", () => {
		function Parent() {
			const [n, setN] = useState(0);
			return (
				<>
					<button onClick={() => setN(n + 1)}>tick</button>
					<SmokedSearch items={items.map((i) => ({ ...i }))} />
				</>
			);
		}
		const { container, getByText } = render(<Parent />);
		const { input, options } = q(container);
		type(input, "l");
		fireEvent.keyDown(input, { key: "ArrowDown" });
		const id = options()[0]!.id;
		fireEvent.click(getByText("tick"));
		expect(input.getAttribute("aria-activedescendant")).toBe(id);
	});

	it("points ref at the input", () => {
		const ref = createRef<HTMLInputElement>();
		const { container } = render(<SmokedSearch items={items} ref={ref} />);
		expect(ref.current).toBe(q(container).input);
	});

	it("keeps the CSS fallback when the engine is unavailable, and detaches on unmount", () => {
		attach.mockImplementation(() => null);
		const a = render(<SmokedSearch items={items} />);
		type(q(a.container).input, "l");
		expect(q(a.container).list()).not.toBeNull();
		expect(a.container.querySelector("[data-glass-host]")!.hasAttribute("data-glass")).toBe(false);
		a.unmount();
		attach.mockImplementation(() => view);
		const b = render(<SmokedSearch items={items} />);
		b.unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("ends Strict Mode's double mount with exactly one live view", () => {
		const { unmount } = render(
			<StrictMode>
				<SmokedSearch items={items} />
			</StrictMode>
		);
		expect(view.detach.mock.calls.length).toBe(attach.mock.calls.length - 1);
		unmount();
		expect(view.detach.mock.calls.length).toBe(attach.mock.calls.length);
	});

	it("scrolls the row ArrowUp makes active into view once the list mounts", () => {
		// jsdom has no layout: rows 40px tall, a 100px tall list that keeps its scroll.
		const top = vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockImplementation(function (
			this: HTMLElement
		) {
			const m = /-option-(\d+)$/.exec(this.id);
			return m ? Number(m[1]) * 40 : 0;
		});
		const height = vi
			.spyOn(HTMLElement.prototype, "offsetHeight", "get")
			.mockImplementation(() => 40);
		const client = vi.spyOn(Element.prototype, "clientHeight", "get").mockImplementation(function (
			this: Element
		) {
			return this.getAttribute("role") === "listbox" ? 100 : 0;
		});
		try {
			const { container } = render(<SmokedSearch items={items} />);
			const { input, list, options } = q(container);
			fireEvent.focus(input);
			fireEvent.keyDown(input, { key: "ArrowUp" });
			expect(input.getAttribute("aria-activedescendant")).toBe(options()[3]!.id);
			// Last row: 120 to 160, plus the 6px pad, in a 100px list.
			expect(list()!.scrollTop).toBe(66);
		} finally {
			top.mockRestore();
			height.mockRestore();
			client.mockRestore();
		}
	});

	it("leaves keys and uncommitted text to an input method while it composes", () => {
		const onSelect = vi.fn();
		const { container } = render(<SmokedSearch items={items} onSelect={onSelect} />);
		const { input, list, options } = q(container);
		type(input, "lon");
		fireEvent.keyDown(input, { key: "ArrowDown" });
		const enter = new KeyboardEvent("keydown", {
			key: "Enter",
			keyCode: 229,
			isComposing: true,
			cancelable: true,
			bubbles: true,
		});
		act(() => {
			input.dispatchEvent(enter);
		});
		expect(enter.defaultPrevented).toBe(false);
		expect(onSelect).not.toHaveBeenCalled();
		fireEvent.keyDown(input, { key: "Escape" });
		expect(list()).toBeNull();

		// Text being composed does not filter until the composition ends.
		fireEvent.compositionStart(input);
		fireEvent.change(input, { target: { value: "os" } });
		expect(list()).toBeNull();
		fireEvent.change(input, { target: { value: "osl" } });
		fireEvent.compositionEnd(input);
		expect(input.value).toBe("osl");
		expect(options().map((o) => o.textContent!.trim())).toEqual(["Oslo"]);
	});

	it("names the list after the field's label when no label prop is given", () => {
		const { container } = render(
			<>
				<label htmlFor="topic">Topic</label>
				<SmokedSearch items={items} id="topic" />
			</>
		);
		const { input, list } = q(container);
		type(input, "l");
		expect(list()!.getAttribute("aria-label")).toBe("Topic");
	});

	it("lets a controlled value go back to nothing picked", () => {
		function Harness() {
			const [value, setValue] = useState<string | undefined>();
			return (
				<>
					<button type="button" onClick={() => setValue(undefined)}>
						reset
					</button>
					<SmokedSearch items={items} value={value} onValueChange={setValue} />
				</>
			);
		}
		const { container, getByText } = render(<Harness />);
		const { input, options } = q(container);
		type(input, "l");
		fireEvent.click(options().find((o) => o.textContent!.includes("Lisbon"))!);
		type(input, "l");
		expect(options().filter((o) => o.hasAttribute("data-selected"))).toHaveLength(1);
		fireEvent.blur(input);
		fireEvent.click(getByText("reset"));
		type(input, "li");
		expect(options().filter((o) => o.hasAttribute("data-selected"))).toEqual([]);
	});

	it("passes the tone to the engine and the fixed tone to the host", () => {
		const { container, rerender } = render(
			<SmokedSearch tone={"auto"} items={items} label="City" />
		);
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = container.querySelector("[data-glass-host]") as HTMLElement;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		rerender(<SmokedSearch tone={"day"} items={items} label="City" />);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
		rerender(<SmokedSearch tone={"night"} items={items} label="City" />);
		expect(host.getAttribute("data-glass-tone")).toBe("night");
	});
});
