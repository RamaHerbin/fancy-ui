import { StrictMode } from "react";
import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MoltenButton } from "./MoltenButton.js";
import { MOLTEN_BUTTON_HUE } from "./molten-button-core.js";

/**
 * jsdom does not implement `PointerEvent`; without it `fireEvent.pointerDown`
 * falls back to a plain `Event` and drops `button`, `clientX` and `pointerType`.
 * Extending `MouseEvent` keeps them. Test-only, installed only when missing.
 */
class PointerEventPolyfill extends MouseEvent {
	readonly pointerId: number;
	readonly pointerType: string;
	readonly isPrimary: boolean;

	constructor(type: string, init: PointerEventInit = {}) {
		super(type, init);
		this.pointerId = init.pointerId ?? 0;
		this.pointerType = init.pointerType ?? "";
		this.isPrimary = init.isPrimary ?? false;
	}
}

if (typeof window.PointerEvent === "undefined") {
	Object.defineProperty(window, "PointerEvent", {
		writable: true,
		configurable: true,
		value: PointerEventPolyfill,
	});
}

const view = { setScene: vi.fn(), pointer: vi.fn(), refresh: vi.fn(), detach: vi.fn() };
const attach = vi.fn<(...args: unknown[]) => typeof view | null>(() => view);

vi.mock("../../internals/molten/molten-engine.js", async (original) => ({
	...(await original<typeof import("../../internals/molten/molten-engine.js")>()),
	attachMolten: (...args: unknown[]) => attach(...args),
}));

function setMedia(reduced: boolean, dark = false): void {
	window.matchMedia = ((query: string) => ({
		matches: (reduced && query.includes("reduce")) || (dark && query.includes("dark")),
		media: query,
		addEventListener: () => {},
		removeEventListener: () => {},
		addListener: () => {},
		removeListener: () => {},
	})) as unknown as typeof window.matchMedia;
}

function lastScene(): Record<string, unknown> {
	const calls = view.setScene.mock.calls;
	return calls[calls.length - 1]![0] as Record<string, unknown>;
}

describe("MoltenButton", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		for (const fn of Object.values(view)) fn.mockClear();
		setMedia(false);
		document.documentElement.classList.remove("dark");
	});

	afterEach(cleanup);

	it("renders the button and the decorative canvas in SSR markup, before any effect", async () => {
		const { renderToString } = await import("react-dom/server");
		const html = renderToString(<MoltenButton>Continue</MoltenButton>);
		expect(html).toContain("<button");
		expect(html).toContain("fancy-molten-button");
		expect(html).toContain("data-molten-host");
		expect(html).toContain("<canvas");
		expect(html).toContain('aria-hidden="true"');
		expect(html).toContain("--molten-hue");
		expect(html).toContain("Continue");
		expect(html).not.toContain('data-molten="on"');
		expect(renderToString(<MoltenButton href="/a">Go</MoltenButton>)).toMatch(/<a [^>]*href="\/a"/);
		expect(html).toBe(renderToString(<MoltenButton>Continue</MoltenButton>));
	});

	it("renders a native button with its label over a decorative canvas", () => {
		const { getByRole, container } = render(<MoltenButton>Continue</MoltenButton>);
		const button = getByRole("button", { name: "Continue" });
		expect(button.getAttribute("type")).toBe("button");
		expect(button.hasAttribute("data-molten-host")).toBe(true);
		const canvas = container.querySelector("canvas")!;
		expect(canvas.parentElement).toBe(button);
		expect(canvas.getAttribute("aria-hidden")).toBe("true");
		expect(button.style.getPropertyValue("--molten-hue").trim()).toBe(String(MOLTEN_BUTTON_HUE));
	});

	it("attaches one view with the first scene already set", () => {
		const { getByRole } = render(
			<MoltenButton hue={200} reflection theme="light">
				Continue
			</MoltenButton>
		);
		const button = getByRole("button");
		expect(attach).toHaveBeenCalledTimes(1);
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts.host).toBe(button);
		expect(opts.canvas).toBe(button.querySelector("canvas"));
		expect(opts.scene).toEqual({
			kind: "button",
			ribbons: 0,
			press: 0,
			hue: 200,
			theme: "light",
			reflection: true,
			reducedMotion: false,
		});
	});

	it("forwards prop changes through setScene without re-attaching", () => {
		const { rerender } = render(<MoltenButton>Continue</MoltenButton>);
		rerender(
			<MoltenButton hue={40} reflection>
				Continue
			</MoltenButton>
		);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(lastScene()).toMatchObject({ hue: 40, reflection: true });
	});

	it("raises ribbons on pointer hover, leans them toward the pointer and melts on leave", () => {
		const { getByRole } = render(<MoltenButton>Continue</MoltenButton>);
		const button = getByRole("button");
		fireEvent.pointerEnter(button, { pointerType: "mouse" });
		expect(lastScene().ribbons).toBe(1);
		fireEvent.pointerMove(button, { clientX: 12, clientY: 8 });
		expect(view.pointer).toHaveBeenLastCalledWith(12, 8, true);
		fireEvent.pointerLeave(button);
		expect(lastScene().ribbons).toBe(0);
		expect(view.pointer).toHaveBeenLastCalledWith(0, 0, false);
	});

	it("does not raise ribbons for touch, but a touch press still squashes", () => {
		const { getByRole } = render(<MoltenButton>Continue</MoltenButton>);
		const button = getByRole("button");
		fireEvent.pointerEnter(button, { pointerType: "touch" });
		expect(view.setScene).not.toHaveBeenCalledWith(expect.objectContaining({ ribbons: 1 }));
		fireEvent.pointerDown(button, { button: 0, pointerType: "touch" });
		expect(lastScene().press).toBe(1);
		expect(button.hasAttribute("data-pressed")).toBe(true);
		fireEvent.pointerUp(button);
		expect(lastScene().press).toBe(0);
	});

	it("presses from the keyboard on Space and Enter and raises ribbons for keyboard focus", () => {
		const onKeyDown = vi.fn();
		const { getByRole } = render(<MoltenButton onKeyDown={onKeyDown}>Continue</MoltenButton>);
		const button = getByRole("button");
		act(() => button.focus());
		fireEvent.keyDown(button, { key: " " });
		expect(lastScene()).toMatchObject({ press: 1, ribbons: 1 });
		expect(onKeyDown).toHaveBeenCalledTimes(1);
		fireEvent.keyUp(button, { key: " " });
		expect(lastScene().press).toBe(0);
		fireEvent.keyDown(button, { key: "Enter" });
		expect(lastScene().press).toBe(1);
		fireEvent.keyUp(button, { key: "Enter" });
		expect(lastScene().press).toBe(0);
		fireEvent.blur(button);
		expect(lastScene().ribbons).toBe(0);
	});

	it("does not press a link on Space", () => {
		const { getByRole } = render(<MoltenButton href="/plans">Continue</MoltenButton>);
		fireEvent.keyDown(getByRole("link"), { key: " " });
		expect(view.setScene).not.toHaveBeenCalledWith(expect.objectContaining({ press: 1 }));
	});

	it("renders an anchor when href is set", () => {
		const { getByRole } = render(<MoltenButton href="/plans">Continue</MoltenButton>);
		const link = getByRole("link", { name: "Continue" });
		expect(link.getAttribute("href")).toBe("/plans");
		expect(link.hasAttribute("type")).toBe(false);
	});

	it("is busy while loading: aria-busy, focusable, refuses clicks, liquid settled", () => {
		const onClick = vi.fn();
		const { getByRole } = render(
			<MoltenButton loading onClick={onClick}>
				Continue
			</MoltenButton>
		);
		const button = getByRole("button");
		expect(button.getAttribute("aria-busy")).toBe("true");
		expect(button.getAttribute("aria-disabled")).toBe("true");
		expect(button.hasAttribute("disabled")).toBe(false);
		expect(button.querySelector(".fancy-molten-button-spinner")).not.toBeNull();
		fireEvent.pointerEnter(button, { pointerType: "mouse" });
		fireEvent.pointerDown(button, { button: 0 });
		fireEvent.click(button);
		expect(onClick).not.toHaveBeenCalled();
		expect(view.setScene).not.toHaveBeenCalledWith(expect.objectContaining({ ribbons: 1 }));
		expect(view.setScene).not.toHaveBeenCalledWith(expect.objectContaining({ press: 1 }));
	});

	it("calls onClick when idle", () => {
		const onClick = vi.fn();
		const { getByRole } = render(<MoltenButton onClick={onClick}>Continue</MoltenButton>);
		fireEvent.click(getByRole("button"));
		expect(onClick).toHaveBeenCalledTimes(1);
	});

	it("disables a button natively and takes a link out of the tab order", () => {
		const onClick = vi.fn();
		const a = render(
			<MoltenButton disabled onClick={onClick}>
				Continue
			</MoltenButton>
		);
		expect((a.getByRole("button") as HTMLButtonElement).disabled).toBe(true);
		expect((attach.mock.calls[0]![0] as { scene: Record<string, unknown> }).scene).toMatchObject({
			ribbons: 0,
			press: 0,
		});
		cleanup();
		const b = render(
			<MoltenButton disabled href="/x" onClick={onClick}>
				Continue
			</MoltenButton>
		);
		const link = b.container.querySelector("a")!;
		expect(link.hasAttribute("href")).toBe(false);
		expect(link.getAttribute("aria-disabled")).toBe("true");
		expect(link.getAttribute("tabindex")).toBe("-1");
		fireEvent.click(link);
		expect(onClick).not.toHaveBeenCalled();
	});

	it("settles a held press when it turns disabled", () => {
		const { getByRole, rerender } = render(<MoltenButton>Continue</MoltenButton>);
		fireEvent.pointerDown(getByRole("button"), { button: 0 });
		expect(lastScene().press).toBe(1);
		rerender(<MoltenButton disabled>Continue</MoltenButton>);
		expect(lastScene().press).toBe(0);
	});

	it("passes reduced motion and keeps ribbons down under it", () => {
		setMedia(true);
		const { getByRole } = render(<MoltenButton>Continue</MoltenButton>);
		const opts = attach.mock.calls[0]![0] as { scene: Record<string, unknown> };
		expect(opts.scene.reducedMotion).toBe(true);
		fireEvent.pointerEnter(getByRole("button"), { pointerType: "mouse" });
		expect(view.setScene).not.toHaveBeenCalledWith(expect.objectContaining({ ribbons: 1 }));
	});

	it("keeps the CSS liquid when the engine cannot start, and detaches on unmount", () => {
		attach.mockImplementation(() => null);
		const a = render(<MoltenButton>Continue</MoltenButton>);
		const button = a.getByRole("button");
		expect(button.hasAttribute("data-molten")).toBe(false);
		fireEvent.pointerEnter(button, { pointerType: "mouse" });
		expect(view.setScene).not.toHaveBeenCalled();
		cleanup();
		attach.mockImplementation(() => view);
		const b = render(<MoltenButton>Continue</MoltenButton>);
		b.unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("ends Strict Mode's double mount with exactly one live view", () => {
		const { unmount } = render(
			<StrictMode>
				<MoltenButton>Continue</MoltenButton>
			</StrictMode>
		);
		expect(attach.mock.calls.length - view.detach.mock.calls.length).toBe(1);
		unmount();
		expect(view.detach.mock.calls.length).toBe(attach.mock.calls.length);
	});

	it("reads the page theme in auto and follows a root class change", async () => {
		const { getByRole } = render(<MoltenButton hue={null}>Continue</MoltenButton>);
		const button = getByRole("button");
		expect(button.getAttribute("data-molten-theme")).toBe("light");
		expect(button.getAttribute("data-ink")).toBe("dark");
		act(() => {
			document.documentElement.classList.add("dark");
		});
		await waitFor(() => expect(button.getAttribute("data-molten-theme")).toBe("dark"));
		expect(lastScene()).toMatchObject({ theme: "dark", hue: null });
		expect(button.getAttribute("data-ink")).toBe("light");
	});

	it("merges the class prop and style, sizes, and forwards native attributes", () => {
		const { getByRole } = render(
			<MoltenButton
				className="w-full"
				size="lg"
				id="go"
				style={{ margin: "4px" }}
				aria-label="Go on"
			>
				Continue
			</MoltenButton>
		);
		const button = getByRole("button", { name: "Go on" });
		expect(button.className).toContain("w-full");
		expect(button.className).toContain("h-14");
		expect(button.id).toBe("go");
		expect(button.dataset.size).toBe("lg");
		expect(button.style.margin).toBe("4px");
	});

	it("forwards its ref to the rendered element", () => {
		let node: HTMLButtonElement | HTMLAnchorElement | null = null;
		render(
			<MoltenButton
				ref={(el) => {
					node = el;
				}}
			>
				Continue
			</MoltenButton>
		);
		expect(node).toBeInstanceOf(HTMLButtonElement);
	});
});
