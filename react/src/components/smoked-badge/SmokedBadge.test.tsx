import { createRef, StrictMode } from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SmokedBadge } from "./SmokedBadge.js";
import {
	BADGE_BAND,
	BADGE_DRIFT,
	BADGE_MIN_CONTRAST,
	badgeBand,
	badgeHue,
	fallbackContrast,
} from "./smoked-badge-core.js";

const shape = {
	update: vi.fn(),
	remove: vi.fn(),
	press: vi.fn(),
	release: vi.fn(),
	hover: vi.fn(),
};
const view = { addShape: vi.fn(() => shape), update: vi.fn(), refresh: vi.fn(), detach: vi.fn() };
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

/** Forced colours on, reduced motion off. */
function setForcedColors(): void {
	window.matchMedia = ((query: string) => ({
		matches: query.includes("forced-colors"),
		media: query,
		addEventListener: () => {},
		removeEventListener: () => {},
		addListener: () => {},
		removeListener: () => {},
	})) as unknown as typeof window.matchMedia;
}

describe("SmokedBadge", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.addShape.mockClear();
		view.update.mockClear();
		view.detach.mockClear();
		for (const fn of Object.values(shape)) fn.mockClear();
		setReducedMotion(false);
	});

	afterEach(cleanup);

	it("renders the span, the decorative canvas and the fallback band in SSR markup", async () => {
		const { renderToString } = await import("react-dom/server");
		const html = renderToString(<SmokedBadge>Beta</SmokedBadge>);
		expect(html).toContain("<span");
		expect(html).toContain("fancy-smoked-badge");
		expect(html).toContain("data-glass-host");
		expect(html).toContain("<canvas");
		expect(html).toContain('aria-hidden="true"');
		expect(html).toContain("fancy-smoked-badge-band");
		expect(html).toContain("Beta");
		expect(html).not.toContain("data-glass=");
		expect(renderToString(<SmokedBadge>Beta</SmokedBadge>)).toBe(html);
	});

	it("renders a span with its label over a decorative canvas", () => {
		const { container, getByText } = render(<SmokedBadge>Beta</SmokedBadge>);
		const root = container.querySelector(".fancy-smoked-badge")!;
		expect(root.tagName).toBe("SPAN");
		expect(root.hasAttribute("data-glass-host")).toBe(true);
		expect(root.getAttribute("data-size")).toBe("md");
		expect(root.hasAttribute("data-flow")).toBe(true);
		expect(getByText("Beta")).toBeTruthy();
		const canvas = root.querySelector("canvas")!;
		expect(canvas.getAttribute("aria-hidden")).toBe("true");
		expect(canvas.hasAttribute("data-glass-canvas")).toBe(true);
		const children = Array.from(root.children).map((c) => c.className);
		expect(children).toEqual([
			"fancy-smoked-badge-canvas",
			"fancy-smoked-badge-band",
			"fancy-smoked-badge-inner",
		]);
	});

	it("attaches one view with a light shadow and one still shape carrying a drifting band", () => {
		const { container } = render(<SmokedBadge glow="cyan">Beta</SmokedBadge>);
		const root = container.querySelector(".fancy-smoked-badge")!;
		expect(attach).toHaveBeenCalledTimes(1);
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts.host).toBe(root);
		expect(opts.inner).toBe(root.querySelector(".fancy-smoked-badge-inner"));
		expect(opts).toMatchObject({ backdrop: "none", reducedMotion: false });
		expect(opts.shadow as number).toBeLessThan(1);
		expect(view.addShape).toHaveBeenCalledWith(
			root,
			expect.objectContaining({
				kind: "body",
				glow: "cyan",
				swell: false,
				pull: false,
				press: false,
				band: BADGE_BAND,
				drift: BADGE_DRIFT,
			})
		);
	});

	it("holds the band still with flow off and scales the drift with speed", () => {
		const { rerender, container } = render(<SmokedBadge>Beta</SmokedBadge>);
		rerender(<SmokedBadge flow={false}>Beta</SmokedBadge>);
		expect(shape.update).toHaveBeenLastCalledWith(expect.objectContaining({ drift: 0 }));
		expect(container.querySelector("[data-flow]")).toBeNull();
		rerender(
			<SmokedBadge flow speed={2}>
				Beta
			</SmokedBadge>
		);
		expect(shape.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ drift: BADGE_DRIFT * 2 })
		);
		expect(attach).toHaveBeenCalledTimes(1);
	});

	it("pushes a glow change to the shape without rebuilding the view", () => {
		const { rerender } = render(<SmokedBadge glow="cyan">Beta</SmokedBadge>);
		rerender(<SmokedBadge glow="amber">Beta</SmokedBadge>);
		expect(shape.update).toHaveBeenLastCalledWith(expect.objectContaining({ glow: "amber" }));
		expect(attach).toHaveBeenCalledTimes(1);
	});

	it("holds the band still under forced colours, where the canvas is hidden", () => {
		setForcedColors();
		const { container } = render(<SmokedBadge>Beta</SmokedBadge>);
		expect(view.addShape).toHaveBeenCalledWith(
			expect.anything(),
			expect.objectContaining({ band: BADGE_BAND, drift: 0 })
		);
		expect(container.querySelector("[data-flow]")).toBeNull();
	});

	it("passes reduced motion to the view", () => {
		setReducedMotion(true);
		render(<SmokedBadge>Beta</SmokedBadge>);
		expect(attach.mock.calls[0]![0]).toMatchObject({ reducedMotion: true });
	});

	it("keeps the CSS fallback when the engine is unavailable", () => {
		attach.mockImplementation(() => null);
		const { container } = render(<SmokedBadge>Beta</SmokedBadge>);
		expect(container.querySelector("[data-glass]")).toBeNull();
		expect(view.addShape).not.toHaveBeenCalled();
	});

	it("detaches on unmount", () => {
		const { unmount } = render(<SmokedBadge>Beta</SmokedBadge>);
		unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("ends Strict Mode's double mount with exactly one live view", () => {
		render(
			<StrictMode>
				<SmokedBadge>Beta</SmokedBadge>
			</StrictMode>
		);
		expect(attach.mock.calls.length - view.detach.mock.calls.length).toBe(1);
	});

	it("forwards native attributes, the size and the ref", () => {
		const ref = createRef<HTMLSpanElement>();
		const { container } = render(
			<SmokedBadge ref={ref} size="sm" title="Feature flag" className="ms-2">
				Beta
			</SmokedBadge>
		);
		const root = container.querySelector(".fancy-smoked-badge")!;
		expect(ref.current).toBe(root);
		expect(root.getAttribute("title")).toBe("Feature flag");
		expect(root.getAttribute("data-size")).toBe("sm");
		expect(root.classList.contains("ms-2")).toBe(true);
	});

	it("passes the tone to the engine and the fixed tone to the host", () => {
		const { container, rerender } = render(<SmokedBadge tone={"auto"}>Beta</SmokedBadge>);
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = container.querySelector("[data-glass-host]") as HTMLElement;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		rerender(<SmokedBadge tone={"day"}>Beta</SmokedBadge>);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
		rerender(<SmokedBadge tone={"night"}>Beta</SmokedBadge>);
		expect(host.getAttribute("data-glass-tone")).toBe("night");
	});
});

describe("smoked-badge core", () => {
	it("maps flow and speed to the band fields, never a negative or NaN drift", () => {
		expect(badgeBand(true, 1)).toEqual({ band: BADGE_BAND, drift: BADGE_DRIFT });
		expect(badgeBand(false, 3).drift).toBe(0);
		expect(badgeBand(true, -2).drift).toBe(0);
		expect(badgeBand(true, Number.NaN).drift).toBe(BADGE_DRIFT);
	});

	it("resolves hue names and hex colours for the fallback, violet otherwise", () => {
		expect(badgeHue("green")).toBe("#34d399");
		expect(badgeHue("#abc")).toBe("#abc");
		expect(badgeHue("red")).toBe("#8b5cf6");
		expect(badgeHue(undefined)).toBe("#8b5cf6");
	});

	it("darkens a hue too bright for the ivory label over the fallback band", () => {
		for (const glow of ["cyan", "blue", "violet", "magenta", "green", "amber", "#fde047", "#fff"]) {
			expect(fallbackContrast(badgeHue(glow))).toBeGreaterThanOrEqual(BADGE_MIN_CONTRAST);
		}
		expect(fallbackContrast("#ffffff")).toBeLessThan(BADGE_MIN_CONTRAST);
		expect(badgeHue("#ffffff")).not.toBe("#ffffff");
		// A hue dark enough already is left alone.
		expect(badgeHue("#8b5cf6")).toBe("#8b5cf6");
	});
});
