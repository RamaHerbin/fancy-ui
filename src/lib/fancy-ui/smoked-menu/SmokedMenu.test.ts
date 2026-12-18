import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { flushSync, tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Harness from "./SmokedMenuHarness.test.svelte";
import { SMOKED_MENU_CLOSE_INTENT_MS, SMOKED_MENU_OPEN_INTENT_MS } from "./smoked-menu-core.js";

interface Shape {
	spec: Record<string, unknown>;
	update: ReturnType<typeof vi.fn>;
	remove: ReturnType<typeof vi.fn>;
	press: ReturnType<typeof vi.fn>;
	release: ReturnType<typeof vi.fn>;
	hover: ReturnType<typeof vi.fn>;
}
let shapes: Shape[] = [];
const view = {
	addShape: vi.fn((_el: unknown, spec: Record<string, unknown>) => {
		const s: Shape = {
			spec: { ...spec },
			update: vi.fn((next: Record<string, unknown>) => Object.assign(s.spec, next)),
			remove: vi.fn(),
			press: vi.fn(),
			release: vi.fn(),
			hover: vi.fn(),
		};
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

async function settle() {
	flushSync();
	await tick();
	await tick();
	flushSync();
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const active = () => document.activeElement as HTMLElement;
const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, " ").trim();

function q(container: HTMLElement) {
	const trigger = container.querySelector<HTMLButtonElement>(".fancy-smoked-menu-trigger")!;
	const menus = () => [...container.querySelectorAll<HTMLElement>("[role=menu]")];
	const item = (label: string) =>
		[...container.querySelectorAll<HTMLElement>("[role^=menuitem]")].find(
			(el) => el.querySelector(".fancy-smoked-menu-item-label")?.textContent?.trim() === label
		)!;
	return { trigger, menus, item };
}

async function openWith(trigger: HTMLElement, key = "ArrowDown") {
	trigger.focus();
	await fireEvent.keyDown(trigger, { key });
	await settle();
}

describe("SmokedMenu", () => {
	beforeEach(() => {
		shapes = [];
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.addShape.mockClear();
		view.detach.mockClear();
		setReducedMotion(true);
	});
	afterEach(() => cleanup());

	it("renders a closed menu button", () => {
		const { container } = render(Harness);
		const { trigger, menus } = q(container);
		expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
		expect(trigger.getAttribute("aria-expanded")).toBe("false");
		expect(menus()).toHaveLength(0);
	});

	it("opens on ArrowDown with focus on the first item, in place, with roles", async () => {
		const { container } = render(Harness);
		const { trigger, menus, item } = q(container);
		await openWith(trigger);
		const [menu] = menus();
		expect(menu).toBeDefined();
		expect(container.querySelector("[data-glass-host]")!.contains(menu!)).toBe(true);
		expect(menu!.getAttribute("aria-labelledby")).toBe(trigger.id);
		expect(trigger.getAttribute("aria-controls")).toBe(menu!.id);
		expect(active()).toBe(item("New"));
		expect(item("Grid").getAttribute("role")).toBe("menuitemcheckbox");
		expect(item("Small").getAttribute("role")).toBe("menuitemradio");
		expect(item("Small").getAttribute("aria-checked")).toBe("true");
		expect(container.querySelector("[role=separator]")).not.toBeNull();
		expect(container.querySelector("[role=group]")!.getAttribute("aria-label")).toBe("Size");
	});

	it("opens on ArrowUp with focus on the last item", async () => {
		const { container } = render(Harness);
		const { trigger, item } = q(container);
		await openWith(trigger, "ArrowUp");
		expect(active()).toBe(item("Delete"));
	});

	it("moves with the arrows, skips disabled items, wraps, Home/End, typeahead", async () => {
		const { container } = render(Harness);
		const { trigger, item } = q(container);
		await openWith(trigger);
		await fireEvent.keyDown(active(), { key: "ArrowDown" });
		expect(active()).toBe(item("More")); // "Locked" is skipped
		await fireEvent.keyDown(active(), { key: "End" });
		expect(active()).toBe(item("Delete"));
		await fireEvent.keyDown(active(), { key: "ArrowDown" });
		expect(active()).toBe(item("New"));
		await fireEvent.keyDown(active(), { key: "Home" });
		expect(active()).toBe(item("New"));
		await fireEvent.keyDown(active(), { key: "g" });
		expect(active()).toBe(item("Grid"));
	});

	it("puts a lit lens under the active item, rose under a destructive one", async () => {
		// jsdom has no layout: give every element a box.
		const w = vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(160);
		const h = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(34);
		try {
			const { container } = render(Harness);
			await openWith(q(container).trigger);
			const lens = shapes.find((s) => s.spec.kind === "lens");
			expect(lens).toBeDefined();
			expect(lens!.spec.light).toBeGreaterThan(0);
			expect(lens!.spec.glow).toBe("violet");
			await fireEvent.keyDown(active(), { key: "End" });
			await settle();
			expect(lens!.spec.glow).toBe("#fb7185");
		} finally {
			w.mockRestore();
			h.mockRestore();
		}
	});

	it("selects an item: calls onSelect, closes, returns focus to the trigger", async () => {
		const onSelect = vi.fn();
		const { container } = render(Harness, { props: { onSelect } });
		const { trigger, menus, item } = q(container);
		await openWith(trigger);
		await fireEvent.click(item("New"));
		await settle();
		expect(onSelect).toHaveBeenCalledWith("New");
		expect(menus()).toHaveLength(0);
		expect(active()).toBe(trigger);
	});

	it("toggles a checkbox item and picks a radio item without closing", async () => {
		const { container } = render(Harness);
		const { trigger, menus, item } = q(container);
		await openWith(trigger);
		await fireEvent.click(item("Grid"));
		await settle();
		expect(item("Grid").getAttribute("aria-checked")).toBe("true");
		await fireEvent.click(item("Large"));
		await settle();
		expect(item("Large").getAttribute("aria-checked")).toBe("true");
		expect(item("Small").getAttribute("aria-checked")).toBe("false");
		expect(menus()).toHaveLength(1);
	});

	it("opens a submenu with ArrowRight and closes it with ArrowLeft", async () => {
		const { container } = render(Harness);
		const { trigger, menus, item } = q(container);
		await openWith(trigger);
		item("More").focus();
		await fireEvent.keyDown(item("More"), { key: "ArrowRight" });
		await settle();
		expect(menus()).toHaveLength(2);
		expect(item("More").getAttribute("aria-expanded")).toBe("true");
		expect(menus()[1]!.getAttribute("aria-labelledby")).toBe(item("More").id);
		expect(active()).toBe(item("Deep"));
		// The parent level does not move on keys meant for the submenu.
		await fireEvent.keyDown(active(), { key: "ArrowDown" });
		expect(active()).toBe(item("Deeper"));
		await fireEvent.keyDown(active(), { key: "ArrowLeft" });
		await settle();
		expect(menus()).toHaveLength(1);
		expect(active()).toBe(item("More"));
	});

	it("hands focus back to the row when the pointer leaves a submenu that holds it", async () => {
		const { container } = render(Harness);
		const { trigger, menus, item } = q(container);
		await openWith(trigger);
		item("More").focus();
		await fireEvent.keyDown(item("More"), { key: "ArrowRight" });
		await settle();
		expect(active()).toBe(item("Deep"));
		await fireEvent.mouseLeave(menus()[1]!);
		await wait(SMOKED_MENU_CLOSE_INTENT_MS + 50);
		await settle();
		expect(menus()).toHaveLength(1);
		expect(active()).toBe(item("More"));
		await fireEvent.keyDown(active(), { key: "Home" });
		expect(active()).toBe(item("New"));
	});

	it("does not pull focus into a submenu opened by hover after a keyboard opening", async () => {
		const { container } = render(Harness);
		const { trigger, menus, item } = q(container);
		await openWith(trigger);
		item("More").focus();
		await fireEvent.keyDown(item("More"), { key: "ArrowRight" });
		await settle();
		await fireEvent.keyDown(active(), { key: "Escape" });
		await settle();
		expect(active()).toBe(item("More"));
		await fireEvent.keyDown(active(), { key: "Home" });
		await fireEvent.mouseEnter(item("More"));
		await wait(SMOKED_MENU_OPEN_INTENT_MS + 50);
		await settle();
		expect(menus()).toHaveLength(2);
		expect(active()).toBe(item("More"));
	});

	it("mirrors the submenu keys in a right-to-left menu", async () => {
		const { container } = render(Harness, { props: { dir: "rtl" } });
		const { trigger, menus, item } = q(container);
		await openWith(trigger);
		// jsdom only cascades `direction` where it implements inheritance.
		if (getComputedStyle(item("More")).direction !== "rtl") return;
		item("More").focus();
		await fireEvent.keyDown(item("More"), { key: "ArrowRight" });
		await settle();
		expect(menus()).toHaveLength(1);
		await fireEvent.keyDown(item("More"), { key: "ArrowLeft" });
		await settle();
		expect(menus()).toHaveLength(2);
		await fireEvent.keyDown(active(), { key: "ArrowRight" });
		await settle();
		expect(menus()).toHaveLength(1);
	});

	it("closes one level per Escape", async () => {
		const { container } = render(Harness);
		const { trigger, menus, item } = q(container);
		await openWith(trigger);
		item("More").focus();
		await fireEvent.keyDown(item("More"), { key: "ArrowRight" });
		await settle();
		await fireEvent.keyDown(active(), { key: "Escape" });
		await settle();
		expect(menus()).toHaveLength(1);
		expect(active()).toBe(item("More"));
		await fireEvent.keyDown(active(), { key: "Escape" });
		await settle();
		expect(menus()).toHaveLength(0);
		expect(active()).toBe(trigger);
		expect(text(trigger)).toBe("Actions");
	});

	it("closes on Tab without pulling focus back", async () => {
		const { container } = render(Harness);
		const { trigger, menus } = q(container);
		await openWith(trigger);
		const before = active();
		await fireEvent.keyDown(before, { key: "Tab" });
		await settle();
		expect(menus()).toHaveLength(0);
		expect(active()).not.toBe(trigger);
	});

	it("keeps the CSS fallback when the engine is absent", async () => {
		attach.mockImplementation(() => null);
		const { container } = render(Harness);
		await openWith(q(container).trigger);
		expect(container.querySelector("[data-glass]")).toBeNull();
		expect(q(container).menus()).toHaveLength(1);
	});
});

describe("SmokedMenu tone", () => {
	beforeEach(() => {
		shapes = [];
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.update.mockClear();
		setReducedMotion(true);
	});

	afterEach(() => cleanup());

	it("forwards the tone to the root and to every submenu level", async () => {
		const { container } = render(Harness);
		expect((attach.mock.calls[0]![0] as { tone: string }).tone).toBe("auto");
		expect(container.querySelector("[data-glass-host]")!.hasAttribute("data-glass-tone")).toBe(
			false
		);
		cleanup();
		attach.mockClear();
		const fixed = render(Harness, { props: { tone: "day" } });
		const { trigger, menus, item } = q(fixed.container);
		expect(
			fixed.container.querySelector("[data-glass-host]")!.getAttribute("data-glass-tone")
		).toBe("day");
		await openWith(trigger);
		item("More").focus();
		await fireEvent.keyDown(item("More"), { key: "ArrowRight" });
		await settle();
		expect(menus()).toHaveLength(2);
		expect(attach.mock.calls.length).toBeGreaterThan(1);
		for (const call of attach.mock.calls) {
			expect((call[0] as { tone: string }).tone).toBe("day");
		}
		expect(menus()[1]!.closest("[data-glass-host]")!.getAttribute("data-glass-tone")).toBe("day");
	});
});
