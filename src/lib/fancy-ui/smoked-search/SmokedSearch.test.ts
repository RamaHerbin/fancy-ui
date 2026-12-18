import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { flushSync } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SmokedSearch from "./SmokedSearch.svelte";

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

function setReducedMotion(matches: boolean): void {
	window.matchMedia = ((query: string) => ({
		matches: matches && query.includes("reduce"),
		media: query,
		addEventListener: () => {},
		removeEventListener: () => {},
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

async function type(input: HTMLInputElement, text: string) {
	await fireEvent.focus(input);
	await fireEvent.input(input, { target: { value: text } });
	flushSync();
}

describe("SmokedSearch", () => {
	beforeEach(() => {
		shapes = [];
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.addShape.mockClear();
		view.detach.mockClear();
		setReducedMotion(true);
		vi.useRealTimers();
	});

	afterEach(() => cleanup());

	it("is a closed combobox until a query matches", async () => {
		const { container } = render(SmokedSearch, { props: { items, label: "City" } });
		const { input, list } = q(container);
		expect(input.getAttribute("aria-expanded")).toBe("false");
		expect(input.getAttribute("aria-haspopup")).toBe("listbox");
		expect(input.getAttribute("aria-autocomplete")).toBe("list");
		expect(input.getAttribute("aria-label")).toBe("City");
		expect(input.hasAttribute("aria-controls")).toBe(false);
		expect(list()).toBeNull();
		await fireEvent.focus(input);
		expect(list()).toBeNull();
	});

	it("pours out the matching results and announces their count", async () => {
		const { container } = render(SmokedSearch, { props: { items } });
		const { input, list, options, status } = q(container);
		await type(input, "l");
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
		// The panel's height follows the rows (40 + 40 + 56 + 40, plus 2 × 6 padding).
		expect(list()!.style.height).toBe("188px");
	});

	it("moves the active option with the arrows, skipping disabled ones", async () => {
		const { container } = render(SmokedSearch, { props: { items } });
		const { input, options } = q(container);
		await type(input, "l");
		await fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(input.getAttribute("aria-activedescendant")).toBe(options()[0]!.id);
		expect(options()[0]!.getAttribute("aria-selected")).toBe("true");
		await fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(input.getAttribute("aria-activedescendant")).toBe(options()[2]!.id);
		await fireEvent.keyDown(input, { key: "Home" });
		expect(input.getAttribute("aria-activedescendant")).toBe(options()[0]!.id);
		await fireEvent.keyDown(input, { key: "End" });
		expect(input.getAttribute("aria-activedescendant")).toBe(options()[3]!.id);
		await fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(input.getAttribute("aria-activedescendant")).toBe(options()[0]!.id);
	});

	it("selects with Enter: value, query, onSelect, then closes", async () => {
		const onSelect = vi.fn();
		const { container, component } = render(SmokedSearch, { props: { items, onSelect } });
		void component;
		const { input, list } = q(container);
		await type(input, "lon");
		await fireEvent.keyDown(input, { key: "ArrowDown" });
		const enter = new KeyboardEvent("keydown", { key: "Enter", cancelable: true, bubbles: true });
		input.dispatchEvent(enter);
		flushSync();
		expect(enter.defaultPrevented).toBe(true);
		expect(onSelect).toHaveBeenCalledWith(items[2]);
		expect(input.value).toBe("London");
		expect(input.getAttribute("aria-expanded")).toBe("false");
		expect(list()).toBeNull();
	});

	it("lets Enter submit the form when no option is active", async () => {
		const { container } = render(SmokedSearch, { props: { items, name: "q" } });
		const { input } = q(container);
		expect(input.name).toBe("q");
		await type(input, "l");
		const enter = new KeyboardEvent("keydown", { key: "Enter", cancelable: true, bubbles: true });
		input.dispatchEvent(enter);
		expect(enter.defaultPrevented).toBe(false);
	});

	it("selects on click without blurring the field", async () => {
		const onSelect = vi.fn();
		const { container } = render(SmokedSearch, { props: { items, onSelect } });
		const { input, list, options } = q(container);
		await type(input, "o");
		const down = new MouseEvent("mousedown", { cancelable: true, bubbles: true });
		options()[0]!.dispatchEvent(down);
		expect(down.defaultPrevented).toBe(true);
		await fireEvent.click(options().find((o) => o.textContent!.includes("Oslo"))!);
		expect(onSelect).toHaveBeenCalledWith(items[3]);
		expect(list()).toBeNull();
	});

	it("Escape closes first, then clears", async () => {
		const { container } = render(SmokedSearch, { props: { items } });
		const { input, list } = q(container);
		await type(input, "l");
		await fireEvent.keyDown(input, { key: "Escape" });
		expect(list()).toBeNull();
		expect(input.value).toBe("l");
		await fireEvent.keyDown(input, { key: "Escape" });
		expect(input.value).toBe("");
	});

	it("opens on ArrowDown with a blank query to browse everything", async () => {
		const { container } = render(SmokedSearch, { props: { items } });
		const { input, options } = q(container);
		await fireEvent.focus(input);
		await fireEvent.keyDown(input, { key: "ArrowDown" });
		expect(options()).toHaveLength(4);
		expect(input.getAttribute("aria-activedescendant")).toBe(options()[0]!.id);
	});

	it("retracts and announces the empty text when nothing matches", async () => {
		const { container } = render(SmokedSearch, { props: { items, emptyText: "Nothing" } });
		const { input, list, status } = q(container);
		await type(input, "zz");
		expect(list()).toBeNull();
		expect(status.textContent).toBe("Nothing");
		expect(container.querySelector(".fancy-smoked-search-empty")!.textContent).toBe("Nothing");
	});

	it("closes when focus leaves", async () => {
		const { container } = render(SmokedSearch, { props: { items } });
		const { input, list } = q(container);
		await type(input, "l");
		await fireEvent.blur(input);
		expect(list()).toBeNull();
		expect(input.getAttribute("aria-expanded")).toBe("false");
	});

	it("keeps the panel mounted while the glass retracts", async () => {
		vi.useFakeTimers();
		setReducedMotion(false);
		const { container } = render(SmokedSearch, { props: { items } });
		const { input, list } = q(container);
		await type(input, "l");
		await fireEvent.keyDown(input, { key: "Escape" });
		flushSync();
		expect(list()).not.toBeNull();
		expect(list()!.dataset.state).toBe("closing");
		vi.advanceTimersByTime(400);
		flushSync();
		expect(list()).toBeNull();
	});

	it("debounces the filtering", async () => {
		vi.useFakeTimers();
		const { container } = render(SmokedSearch, { props: { items, debounceMs: 200 } });
		const { input, list } = q(container);
		await type(input, "l");
		expect(list()).toBeNull();
		vi.advanceTimersByTime(200);
		flushSync();
		expect(list()).not.toBeNull();
	});

	it("uses a custom filter and marks the list busy while loading", async () => {
		const { container } = render(SmokedSearch, {
			props: { items, filter: () => true, loading: true },
		});
		const { input, list, status } = q(container);
		await type(input, "anything");
		expect(list()!.getAttribute("aria-busy")).toBe("true");
		expect(input.getAttribute("aria-busy")).toBe("true");
		expect(status.textContent).toBe("");
	});

	it("keeps the CSS fallback when the engine is unavailable, and detaches on unmount", async () => {
		attach.mockImplementation(() => null);
		const a = render(SmokedSearch, { props: { items } });
		await type(q(a.container).input, "l");
		expect(q(a.container).list()).not.toBeNull();
		expect(a.container.querySelector("[data-glass-host]")!.hasAttribute("data-glass")).toBe(false);
		a.unmount();
		attach.mockImplementation(() => view);
		const b = render(SmokedSearch, { props: { items } });
		b.unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("scrolls the row ArrowUp makes active into view once the list mounts", async () => {
		// jsdom has no layout: rows 40px tall, a 100px tall list that keeps its scroll.
		const proto = HTMLElement.prototype;
		const top = vi.spyOn(proto, "offsetTop", "get").mockImplementation(function (
			this: HTMLElement
		) {
			const m = /-option-(\d+)$/.exec(this.id);
			return m ? Number(m[1]) * 40 : 0;
		});
		const height = vi.spyOn(proto, "offsetHeight", "get").mockImplementation(() => 40);
		const client = vi.spyOn(Element.prototype, "clientHeight", "get").mockImplementation(function (
			this: Element
		) {
			return this.getAttribute("role") === "listbox" ? 100 : 0;
		});
		try {
			const { container } = render(SmokedSearch, { props: { items } });
			const { input, list, options } = q(container);
			await fireEvent.focus(input);
			await fireEvent.keyDown(input, { key: "ArrowUp" });
			flushSync();
			expect(input.getAttribute("aria-activedescendant")).toBe(options()[3]!.id);
			// Last row: 120 to 160, plus the 6px pad, in a 100px list.
			expect(list()!.scrollTop).toBe(66);
		} finally {
			top.mockRestore();
			height.mockRestore();
			client.mockRestore();
		}
	});

	it("leaves keys and uncommitted text to an input method while it composes", async () => {
		const onSelect = vi.fn();
		const { container } = render(SmokedSearch, { props: { items, onSelect } });
		const { input, list } = q(container);
		await type(input, "lon");
		await fireEvent.keyDown(input, { key: "ArrowDown" });
		const enter = new KeyboardEvent("keydown", {
			key: "Enter",
			keyCode: 229,
			isComposing: true,
			cancelable: true,
			bubbles: true,
		});
		input.dispatchEvent(enter);
		flushSync();
		expect(enter.defaultPrevented).toBe(false);
		expect(onSelect).not.toHaveBeenCalled();
		await fireEvent.keyDown(input, { key: "Escape" });
		expect(list()).toBeNull();

		// Text being composed does not filter until the composition ends.
		await fireEvent.compositionStart(input);
		await fireEvent.input(input, { target: { value: "os" } });
		flushSync();
		expect(list()).toBeNull();
		await fireEvent.compositionEnd(input, { target: { value: "osl" } });
		flushSync();
		expect(
			q(container)
				.options()
				.map((o) => o.textContent!.trim())
		).toEqual(["Oslo"]);
	});

	it("names the list after the field's label when no label prop is given", async () => {
		const label = document.createElement("label");
		label.htmlFor = "topic";
		label.textContent = "Topic";
		document.body.append(label);
		try {
			const { container } = render(SmokedSearch, { props: { items, id: "topic" } });
			const { input, list } = q(container);
			await type(input, "l");
			expect(list()!.getAttribute("aria-label")).toBe("Topic");
		} finally {
			label.remove();
		}
	});
});

describe("SmokedSearch tone", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.update.mockClear();
	});

	afterEach(() => cleanup());

	it("passes the tone to the engine and the fixed tone to the host", async () => {
		const { container, rerender } = render(SmokedSearch, { props: { items, label: "City" } });
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = container.querySelector("[data-glass-host]") as HTMLElement;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		await rerender({ items, label: "City", tone: "day" });
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
		await rerender({ items, label: "City", tone: "night" });
		expect(host.getAttribute("data-glass-tone")).toBe("night");
	});
});
