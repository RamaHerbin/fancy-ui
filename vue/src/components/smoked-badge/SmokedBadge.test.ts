import { cleanup, render } from "@testing-library/vue";
import { renderToString } from "vue/server-renderer";
import { createSSRApp, h, nextTick } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SmokedBadge from "./SmokedBadge.vue";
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
	})) as unknown as typeof window.matchMedia;
}

/** Forced colours on, reduced motion off. */
function setForcedColors(): void {
	window.matchMedia = ((query: string) => ({
		matches: query.includes("forced-colors"),
		media: query,
		addEventListener: () => {},
		removeEventListener: () => {},
	})) as unknown as typeof window.matchMedia;
}

const slots = { default: "<span>Beta</span>" };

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

	it("renders a span with its label over a decorative canvas", () => {
		const { container, getByText } = render(SmokedBadge, { slots });
		const root = container.querySelector(".fancy-smoked-badge")!;
		expect(root.tagName).toBe("SPAN");
		expect(root.hasAttribute("data-glass-host")).toBe(true);
		expect(root.getAttribute("data-size")).toBe("md");
		expect(root.hasAttribute("data-flow")).toBe(true);
		expect(getByText("Beta")).toBeTruthy();
		const canvas = root.querySelector("canvas")!;
		expect(canvas.getAttribute("aria-hidden")).toBe("true");
		expect(canvas.hasAttribute("data-glass-canvas")).toBe(true);
		expect(root.querySelector(".fancy-smoked-badge-band")!.getAttribute("aria-hidden")).toBe(
			"true"
		);
	});

	it("puts the canvas and the fallback band in server markup, deterministically", async () => {
		const html = await renderToString(createSSRApp(SmokedBadge));
		expect(html).toContain("<span");
		expect(html).toContain("data-glass-host");
		expect(html).toContain("<canvas");
		expect(html).toContain('aria-hidden="true"');
		expect(html).toContain("fancy-smoked-badge-band");
		expect(html).not.toContain('data-glass="on"');
		expect(await renderToString(createSSRApp(SmokedBadge))).toBe(html);
	});

	it("attaches one view with a light shadow and one still shape carrying a drifting band", () => {
		const { container } = render(SmokedBadge, { props: { glow: "cyan" }, slots });
		const root = container.querySelector(".fancy-smoked-badge")!;
		expect(attach).toHaveBeenCalledTimes(1);
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts.host).toBe(root);
		expect(opts.canvas).toBe(root.querySelector("canvas"));
		expect(opts.inner).toBe(root.querySelector(".fancy-smoked-badge-inner"));
		expect(opts).toMatchObject({ backdrop: "none", reducedMotion: false });
		expect(opts.shadow).toBeLessThan(1);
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

	it("holds the band still with flow off and scales the drift with speed", async () => {
		const { rerender, container } = render(SmokedBadge, { slots });
		await rerender({ flow: false });
		expect(shape.update).toHaveBeenLastCalledWith(expect.objectContaining({ drift: 0 }));
		expect(container.querySelector("[data-flow]")).toBeNull();
		await rerender({ flow: true, speed: 2 });
		expect(shape.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ drift: BADGE_DRIFT * 2 })
		);
		expect(attach).toHaveBeenCalledTimes(1);
	});

	it("updates the glow without a new view", async () => {
		const { rerender } = render(SmokedBadge, { slots });
		await rerender({ glow: "amber" });
		expect(shape.update).toHaveBeenLastCalledWith(expect.objectContaining({ glow: "amber" }));
		expect(attach).toHaveBeenCalledTimes(1);
	});

	it("holds the band still under forced colours, where the canvas is hidden", async () => {
		setForcedColors();
		const { container } = render(SmokedBadge, { slots });
		await nextTick();
		expect(view.addShape).toHaveBeenCalledWith(
			expect.anything(),
			expect.objectContaining({ band: BADGE_BAND, drift: 0 })
		);
		expect(container.querySelector("[data-flow]")).toBeNull();
	});

	it("passes reduced motion to the view", () => {
		setReducedMotion(true);
		render(SmokedBadge, { slots });
		expect(attach.mock.calls[0]![0]).toMatchObject({ reducedMotion: true });
	});

	it("keeps the CSS fallback when the engine is unavailable", () => {
		attach.mockImplementation(() => null);
		const { container } = render(SmokedBadge, { slots });
		expect(container.querySelector("[data-glass]")).toBeNull();
		expect(view.addShape).not.toHaveBeenCalled();
	});

	it("detaches on unmount", () => {
		const { unmount } = render(SmokedBadge, { slots });
		unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("forwards native attributes, the class and the size", () => {
		const { container } = render(SmokedBadge, {
			props: { size: "sm", class: "ms-2" },
			attrs: { title: "Feature flag" },
			slots: { default: () => h("b", "x") },
		});
		const root = container.querySelector(".fancy-smoked-badge")!;
		expect(root.getAttribute("title")).toBe("Feature flag");
		expect(root.getAttribute("data-size")).toBe("sm");
		expect(root.classList.contains("ms-2")).toBe(true);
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

	it("forwards tone to the engine and keeps a fixed tone on the host", async () => {
		const { container, rerender } = render(SmokedBadge, { props: {} });
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts.tone).toBe("auto");
		const host = container.querySelector("[data-glass-host]")!;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		await rerender({ tone: "day" });
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
	});
});
