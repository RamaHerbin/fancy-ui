import { StrictMode, useState } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	SmokedMenu,
	SmokedMenuCheckboxItem,
	SmokedMenuContent,
	SmokedMenuItem,
	SmokedMenuLabel,
	SmokedMenuRadioGroup,
	SmokedMenuRadioItem,
	SmokedMenuSeparator,
	SmokedMenuSub,
	SmokedMenuSubContent,
	SmokedMenuSubTrigger,
	SmokedMenuTrigger,
} from "./index.js";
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
	onSelect?: (label: string) => void;
	onCheckedChange?: (checked: boolean) => void;
	onValueChange?: (value: string) => void;
	dir?: "ltr" | "rtl";
	glow?: string;
	tone?: "auto" | "night" | "day";
}) {
	const { onSelect, onCheckedChange, onValueChange, dir, ...root } = props;
	return (
		<div dir={dir} style={dir === "rtl" ? { direction: "rtl" } : undefined}>
			<SmokedMenu {...root}>
				<SmokedMenuTrigger>Actions</SmokedMenuTrigger>
				<SmokedMenuContent>
					<SmokedMenuItem shortcut="⌘N" onSelect={() => onSelect?.("New")}>
						New
					</SmokedMenuItem>
					<SmokedMenuItem disabled onSelect={() => onSelect?.("Locked")}>
						Locked
					</SmokedMenuItem>
					<SmokedMenuSub>
						<SmokedMenuSubTrigger>More</SmokedMenuSubTrigger>
						<SmokedMenuSubContent>
							<SmokedMenuItem onSelect={() => onSelect?.("Deep")}>Deep</SmokedMenuItem>
							<SmokedMenuItem onSelect={() => onSelect?.("Deeper")}>Deeper</SmokedMenuItem>
						</SmokedMenuSubContent>
					</SmokedMenuSub>
					<SmokedMenuSeparator />
					<SmokedMenuCheckboxItem onCheckedChange={onCheckedChange}>Grid</SmokedMenuCheckboxItem>
					<SmokedMenuLabel>Size</SmokedMenuLabel>
					<SmokedMenuRadioGroup defaultValue="a" label="Size" onValueChange={onValueChange}>
						<SmokedMenuRadioItem value="a">Small</SmokedMenuRadioItem>
						<SmokedMenuRadioItem value="b">Large</SmokedMenuRadioItem>
					</SmokedMenuRadioGroup>
					<SmokedMenuItem variant="destructive" onSelect={() => onSelect?.("Delete")}>
						Delete
					</SmokedMenuItem>
				</SmokedMenuContent>
			</SmokedMenu>
		</div>
	);
}

const active = () => document.activeElement as HTMLElement;
const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, " ").trim();

const wait = (ms: number) =>
	act(async () => {
		await new Promise((r) => setTimeout(r, ms));
	});

async function settle() {
	await act(async () => {
		await Promise.resolve();
	});
}

function q(container: HTMLElement) {
	const trigger = container.querySelector<HTMLButtonElement>(".fancy-smoked-menu-trigger")!;
	const menus = () => [...container.querySelectorAll<HTMLElement>("[role=menu]")];
	const item = (label: string) =>
		[...container.querySelectorAll<HTMLElement>("[role^=menuitem]")].find(
			(el) => el.querySelector(".fancy-smoked-menu-item-label")?.textContent?.trim() === label
		)!;
	return { trigger, menus, item };
}

async function focusEl(el: HTMLElement) {
	await act(async () => {
		el.focus();
	});
}

async function key(el: Element, k: string) {
	await act(async () => {
		fireEvent.keyDown(el, { key: k });
	});
	await settle();
}

async function openWith(trigger: HTMLElement, k = "ArrowDown") {
	trigger.focus();
	await key(trigger, k);
}

describe("SmokedMenu", () => {
	beforeEach(() => {
		shapes = [];
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.addShape.mockClear();
		view.detach.mockClear();
		view.update.mockClear();
		setReducedMotion(true);
	});
	afterEach(() => cleanup());

	it("renders the canvas and a closed menu button in SSR markup", async () => {
		const { renderToString } = await import("react-dom/server");
		const html = renderToString(<Harness />);
		expect(html).toContain('aria-haspopup="menu"');
		expect(html).toContain('aria-expanded="false"');
		expect(html).toContain("data-glass-canvas");
		expect(html).toContain('aria-hidden="true"');
		expect(html).not.toContain('role="menu"');
		expect(html).not.toContain("data-glass=");
		expect(renderToString(<Harness />)).toBe(html);
	});

	it("renders a closed menu button", () => {
		const { container } = render(<Harness />);
		const { trigger, menus } = q(container);
		expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
		expect(trigger.getAttribute("aria-expanded")).toBe("false");
		expect(menus()).toHaveLength(0);
		expect((attach.mock.calls[0]![0] as { union: number }).union).toBe(12);
	});

	it("opens on ArrowDown with focus on the first item, in place, with roles", async () => {
		const { container } = render(<Harness />);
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
		const { container } = render(<Harness />);
		const { trigger, item } = q(container);
		await openWith(trigger, "ArrowUp");
		expect(active()).toBe(item("Delete"));
	});

	it("opens and closes on a click of the trigger", async () => {
		const onOpenChange = vi.fn();
		const { container } = render(<Harness onOpenChange={onOpenChange} />);
		const { trigger, menus } = q(container);
		await act(async () => {
			fireEvent.click(trigger);
		});
		expect(menus()).toHaveLength(1);
		await act(async () => {
			fireEvent.click(trigger);
		});
		expect(menus()).toHaveLength(0);
		expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
	});

	it("moves with the arrows, skips disabled items, wraps, Home/End, typeahead", async () => {
		const { container } = render(<Harness />);
		const { trigger, item } = q(container);
		await openWith(trigger);
		await key(active(), "ArrowDown");
		expect(active()).toBe(item("More")); // "Locked" is skipped
		await key(active(), "End");
		expect(active()).toBe(item("Delete"));
		await key(active(), "ArrowDown");
		expect(active()).toBe(item("New"));
		await key(active(), "Home");
		expect(active()).toBe(item("New"));
		await key(active(), "g");
		expect(active()).toBe(item("Grid"));
		await key(active(), "PageDown");
		expect(active()).toBe(item("Delete"));
		await key(active(), "PageUp");
		expect(active()).toBe(item("New"));
	});

	it("puts a lit lens under the active item, rose under a destructive one", async () => {
		// jsdom has no layout: give every element a box.
		const w = vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(160);
		const h = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(34);
		try {
			const { container } = render(<Harness />);
			await openWith(q(container).trigger);
			const lens = shapes.find((s) => s.spec.kind === "lens");
			expect(lens).toBeDefined();
			expect(lens!.spec.light).toBeGreaterThan(0);
			expect(lens!.spec.glow).toBe("violet");
			await key(active(), "End");
			expect(lens!.spec.glow).toBe("#fb7185");
		} finally {
			w.mockRestore();
			h.mockRestore();
		}
	});

	it("selects an item: calls onSelect, closes, returns focus to the trigger", async () => {
		const onSelect = vi.fn();
		const { container } = render(<Harness onSelect={onSelect} />);
		const { trigger, menus, item } = q(container);
		await openWith(trigger);
		await act(async () => {
			fireEvent.click(item("New"));
		});
		await settle();
		expect(onSelect).toHaveBeenCalledWith("New");
		expect(menus()).toHaveLength(0);
		expect(active()).toBe(trigger);
	});

	it("toggles a checkbox item and picks a radio item without closing", async () => {
		const onCheckedChange = vi.fn();
		const onValueChange = vi.fn();
		const { container } = render(
			<Harness onCheckedChange={onCheckedChange} onValueChange={onValueChange} />
		);
		const { trigger, menus, item } = q(container);
		await openWith(trigger);
		await act(async () => {
			fireEvent.click(item("Grid"));
		});
		expect(item("Grid").getAttribute("aria-checked")).toBe("true");
		expect(onCheckedChange).toHaveBeenCalledWith(true);
		await act(async () => {
			fireEvent.click(item("Large"));
		});
		expect(item("Large").getAttribute("aria-checked")).toBe("true");
		expect(item("Small").getAttribute("aria-checked")).toBe("false");
		expect(onValueChange).toHaveBeenCalledWith("b");
		expect(menus()).toHaveLength(1);
	});

	it("opens a submenu with ArrowRight and closes it with ArrowLeft", async () => {
		const { container } = render(<Harness />);
		const { trigger, menus, item } = q(container);
		await openWith(trigger);
		await focusEl(item("More"));
		await key(item("More"), "ArrowRight");
		expect(menus()).toHaveLength(2);
		expect(item("More").getAttribute("aria-expanded")).toBe("true");
		expect(menus()[1]!.getAttribute("aria-labelledby")).toBe(item("More").id);
		expect(active()).toBe(item("Deep"));
		// The parent level does not move on keys meant for the submenu.
		await key(active(), "ArrowDown");
		expect(active()).toBe(item("Deeper"));
		await key(active(), "ArrowLeft");
		expect(menus()).toHaveLength(1);
		expect(active()).toBe(item("More"));
	});

	it("hands focus back to the row when the pointer leaves a submenu that holds it", async () => {
		const { container } = render(<Harness />);
		const { trigger, menus, item } = q(container);
		await openWith(trigger);
		await focusEl(item("More"));
		await key(item("More"), "ArrowRight");
		expect(active()).toBe(item("Deep"));
		await act(async () => {
			fireEvent.mouseLeave(menus()[1]!);
		});
		await wait(SMOKED_MENU_CLOSE_INTENT_MS + 50);
		await settle();
		expect(menus()).toHaveLength(1);
		expect(active()).toBe(item("More"));
		await key(active(), "Home");
		expect(active()).toBe(item("New"));
	});

	it("does not pull focus into a submenu opened by hover after a keyboard opening", async () => {
		const { container } = render(<Harness />);
		const { trigger, menus, item } = q(container);
		await openWith(trigger);
		await focusEl(item("More"));
		await key(item("More"), "ArrowRight");
		await key(active(), "Escape");
		expect(active()).toBe(item("More"));
		await key(active(), "Home");
		await act(async () => {
			fireEvent.mouseEnter(item("More"));
		});
		await wait(SMOKED_MENU_OPEN_INTENT_MS + 50);
		await settle();
		expect(menus()).toHaveLength(2);
		expect(active()).toBe(item("More"));
	});

	it("mirrors the submenu keys in a right-to-left menu", async () => {
		const { container } = render(<Harness dir="rtl" />);
		const { trigger, menus, item } = q(container);
		await openWith(trigger);
		// jsdom only cascades `direction` where it implements inheritance.
		if (getComputedStyle(item("More")).direction !== "rtl") return;
		await focusEl(item("More"));
		await key(item("More"), "ArrowRight");
		expect(menus()).toHaveLength(1);
		await key(item("More"), "ArrowLeft");
		expect(menus()).toHaveLength(2);
		await key(active(), "ArrowRight");
		expect(menus()).toHaveLength(1);
	});

	it("closes one level per Escape", async () => {
		const { container } = render(<Harness />);
		const { trigger, menus, item } = q(container);
		await openWith(trigger);
		await focusEl(item("More"));
		await key(item("More"), "ArrowRight");
		await key(active(), "Escape");
		expect(menus()).toHaveLength(1);
		expect(active()).toBe(item("More"));
		await key(active(), "Escape");
		expect(menus()).toHaveLength(0);
		expect(active()).toBe(trigger);
		expect(text(trigger)).toBe("Actions");
	});

	it("closes on Tab without pulling focus back", async () => {
		const { container } = render(<Harness />);
		const { trigger, menus } = q(container);
		await openWith(trigger);
		await key(active(), "Tab");
		expect(menus()).toHaveLength(0);
		expect(active()).not.toBe(trigger);
	});

	it("follows a controlled open", async () => {
		function Controlled() {
			const [open, setOpen] = useState(false);
			return (
				<>
					<button type="button" data-testid="toggle" onClick={() => setOpen((o) => !o)} />
					<Harness open={open} onOpenChange={setOpen} />
				</>
			);
		}
		const { container, getByTestId } = render(<Controlled />);
		await act(async () => {
			fireEvent.click(getByTestId("toggle"));
		});
		expect(q(container).menus()).toHaveLength(1);
		await act(async () => {
			fireEvent.click(getByTestId("toggle"));
		});
		expect(q(container).menus()).toHaveLength(0);
	});

	it("keeps the CSS fallback when the engine is absent", async () => {
		attach.mockImplementation(() => null);
		const { container } = render(<Harness />);
		await openWith(q(container).trigger);
		expect(container.querySelector("[data-glass]")).toBeNull();
		expect(q(container).menus()).toHaveLength(1);
		expect(view.addShape).not.toHaveBeenCalled();
	});

	it("gives each submenu its own view and detaches every view on unmount", async () => {
		const { container, unmount } = render(<Harness />);
		const { trigger, item } = q(container);
		await openWith(trigger);
		await focusEl(item("More"));
		await key(item("More"), "ArrowRight");
		expect(attach).toHaveBeenCalledTimes(2);
		unmount();
		expect(view.detach).toHaveBeenCalledTimes(2);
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
