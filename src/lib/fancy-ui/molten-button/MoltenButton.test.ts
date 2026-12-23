import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MoltenButton from "./MoltenButton.svelte";
import { MOLTEN_BUTTON_HUE } from "./molten-button-core";

const view = { setScene: vi.fn(), pointer: vi.fn(), refresh: vi.fn(), detach: vi.fn() };
const attach = vi.fn<(...args: unknown[]) => typeof view | null>(() => view);

vi.mock("../_internals/molten/molten-engine.js", async (original) => ({
	...(await original<typeof import("../_internals/molten/molten-engine")>()),
	attachMolten: (...args: unknown[]) => attach(...args),
}));

function setMedia(reduced: boolean, dark = false): void {
	window.matchMedia = ((query: string) => ({
		matches: (reduced && query.includes("reduce")) || (dark && query.includes("dark")),
		media: query,
		addEventListener: () => {},
		removeEventListener: () => {},
	})) as unknown as typeof window.matchMedia;
}

const label = createRawSnippet(() => ({ render: () => "<span>Continue</span>" }));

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

	afterEach(() => cleanup());

	it("renders a native button with its label over a decorative canvas", () => {
		const { getByRole, container } = render(MoltenButton, { props: { children: label } });
		const button = getByRole("button", { name: "Continue" });
		expect(button.getAttribute("type")).toBe("button");
		expect(button.hasAttribute("data-molten-host")).toBe(true);
		const canvas = container.querySelector("canvas")!;
		expect(canvas.parentElement).toBe(button);
		expect(canvas.getAttribute("aria-hidden")).toBe("true");
		expect(button.style.getPropertyValue("--molten-hue").trim()).toBe(String(MOLTEN_BUTTON_HUE));
	});

	it("attaches one view with the first scene already set", () => {
		const { getByRole } = render(MoltenButton, {
			props: { children: label, hue: 200, reflection: true, theme: "light" },
		});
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

	it("forwards prop changes through setScene without re-attaching", async () => {
		const { rerender } = render(MoltenButton, { props: { children: label } });
		await rerender({ hue: 40, reflection: true });
		expect(attach).toHaveBeenCalledTimes(1);
		expect(lastScene()).toMatchObject({ hue: 40, reflection: true });
	});

	it("raises ribbons on pointer hover, leans them toward the pointer and melts on leave", async () => {
		const { getByRole } = render(MoltenButton, { props: { children: label } });
		const button = getByRole("button");
		await fireEvent.pointerEnter(button, { pointerType: "mouse" });
		expect(lastScene().ribbons).toBe(1);
		await fireEvent.pointerMove(button, { clientX: 12, clientY: 8 });
		expect(view.pointer).toHaveBeenLastCalledWith(12, 8, true);
		await fireEvent.pointerLeave(button);
		expect(lastScene().ribbons).toBe(0);
		expect(view.pointer).toHaveBeenLastCalledWith(0, 0, false);
	});

	it("does not raise ribbons for touch, but a touch press still squashes", async () => {
		const { getByRole } = render(MoltenButton, { props: { children: label } });
		const button = getByRole("button");
		await fireEvent.pointerEnter(button, { pointerType: "touch" });
		expect(view.setScene).not.toHaveBeenCalledWith(expect.objectContaining({ ribbons: 1 }));
		await fireEvent.pointerDown(button, { button: 0, pointerType: "touch" });
		expect(lastScene().press).toBe(1);
		expect(button.hasAttribute("data-pressed")).toBe(true);
		await fireEvent.pointerUp(button);
		expect(lastScene().press).toBe(0);
	});

	it("presses from the keyboard on Space and Enter and raises ribbons for keyboard focus", async () => {
		const onkeydown = vi.fn();
		const { getByRole } = render(MoltenButton, { props: { children: label, onkeydown } });
		const button = getByRole("button");
		button.focus();
		await fireEvent.keyDown(button, { key: " " });
		expect(lastScene()).toMatchObject({ press: 1, ribbons: 1 });
		expect(onkeydown).toHaveBeenCalledTimes(1);
		await fireEvent.keyUp(button, { key: " " });
		expect(lastScene().press).toBe(0);
		await fireEvent.keyDown(button, { key: "Enter" });
		expect(lastScene().press).toBe(1);
		await fireEvent.keyUp(button, { key: "Enter" });
		expect(lastScene().press).toBe(0);
		await fireEvent.blur(button);
		expect(lastScene().ribbons).toBe(0);
	});

	it("does not press a link on Space", async () => {
		const { getByRole } = render(MoltenButton, { props: { children: label, href: "/plans" } });
		const link = getByRole("link");
		await fireEvent.keyDown(link, { key: " " });
		expect(view.setScene).not.toHaveBeenCalledWith(expect.objectContaining({ press: 1 }));
	});

	it("renders an anchor when href is set", () => {
		const { getByRole } = render(MoltenButton, { props: { children: label, href: "/plans" } });
		const link = getByRole("link", { name: "Continue" });
		expect(link.getAttribute("href")).toBe("/plans");
		expect(link.hasAttribute("type")).toBe(false);
	});

	it("is busy while loading: aria-busy, focusable, refuses clicks, liquid settled", async () => {
		const onclick = vi.fn();
		const { getByRole } = render(MoltenButton, {
			props: { children: label, loading: true, onclick },
		});
		const button = getByRole("button");
		expect(button.getAttribute("aria-busy")).toBe("true");
		expect(button.getAttribute("aria-disabled")).toBe("true");
		expect(button.hasAttribute("disabled")).toBe(false);
		expect(button.querySelector(".fancy-molten-button-spinner")).not.toBeNull();
		await fireEvent.pointerEnter(button, { pointerType: "mouse" });
		await fireEvent.pointerDown(button, { button: 0 });
		await fireEvent.click(button);
		expect(onclick).not.toHaveBeenCalled();
		expect(view.setScene).not.toHaveBeenCalledWith(expect.objectContaining({ ribbons: 1 }));
		expect(view.setScene).not.toHaveBeenCalledWith(expect.objectContaining({ press: 1 }));
	});

	it("calls onclick when idle", async () => {
		const onclick = vi.fn();
		const { getByRole } = render(MoltenButton, { props: { children: label, onclick } });
		await fireEvent.click(getByRole("button"));
		expect(onclick).toHaveBeenCalledTimes(1);
	});

	it("disables a button natively and takes a link out of the tab order", async () => {
		const onclick = vi.fn();
		const a = render(MoltenButton, { props: { children: label, disabled: true, onclick } });
		expect((a.getByRole("button") as HTMLButtonElement).disabled).toBe(true);
		expect((attach.mock.calls[0]![0] as { scene: Record<string, unknown> }).scene).toMatchObject({
			ribbons: 0,
			press: 0,
		});
		cleanup();
		const b = render(MoltenButton, {
			props: { children: label, disabled: true, href: "/x", onclick },
		});
		const link = b.container.querySelector("a")!;
		expect(link.hasAttribute("href")).toBe(false);
		expect(link.getAttribute("aria-disabled")).toBe("true");
		expect(link.getAttribute("tabindex")).toBe("-1");
		await fireEvent.click(link);
		expect(onclick).not.toHaveBeenCalled();
	});

	it("settles a held press when it turns disabled", async () => {
		const { getByRole, rerender } = render(MoltenButton, { props: { children: label } });
		await fireEvent.pointerDown(getByRole("button"), { button: 0 });
		expect(lastScene().press).toBe(1);
		await rerender({ disabled: true });
		expect(lastScene().press).toBe(0);
	});

	it("passes reduced motion and keeps ribbons down under it", async () => {
		setMedia(true);
		const { getByRole } = render(MoltenButton, { props: { children: label } });
		const opts = attach.mock.calls[0]![0] as { scene: Record<string, unknown> };
		expect(opts.scene.reducedMotion).toBe(true);
		await fireEvent.pointerEnter(getByRole("button"), { pointerType: "mouse" });
		expect(view.setScene).not.toHaveBeenCalledWith(expect.objectContaining({ ribbons: 1 }));
	});

	it("keeps the CSS liquid when the engine cannot start, and detaches on unmount", async () => {
		attach.mockImplementation(() => null);
		const a = render(MoltenButton, { props: { children: label } });
		const button = a.getByRole("button");
		expect(button.hasAttribute("data-molten")).toBe(false);
		await fireEvent.pointerEnter(button, { pointerType: "mouse" });
		expect(view.setScene).not.toHaveBeenCalled();
		cleanup();
		attach.mockImplementation(() => view);
		const b = render(MoltenButton, { props: { children: label } });
		b.unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("reads the page theme in auto and follows a root class change", async () => {
		const { getByRole } = render(MoltenButton, { props: { children: label, hue: null } });
		const button = getByRole("button");
		expect(button.getAttribute("data-molten-theme")).toBe("light");
		expect(button.getAttribute("data-ink")).toBe("dark");
		document.documentElement.classList.add("dark");
		await vi.waitFor(() => expect(button.getAttribute("data-molten-theme")).toBe("dark"));
		expect(lastScene()).toMatchObject({ theme: "dark", hue: null });
		expect(button.getAttribute("data-ink")).toBe("light");
	});

	it("merges the class prop and style, sizes, and forwards native attributes", () => {
		const { getByRole } = render(MoltenButton, {
			props: {
				children: label,
				class: "w-full",
				size: "lg",
				id: "go",
				style: "margin: 4px",
				"aria-label": "Go on",
			},
		});
		const button = getByRole("button", { name: "Go on" });
		expect(button.className).toContain("w-full");
		expect(button.className).toContain("h-14");
		expect(button.id).toBe("go");
		expect(button.dataset.size).toBe("lg");
		expect(button.style.margin).toBe("4px");
	});
});
