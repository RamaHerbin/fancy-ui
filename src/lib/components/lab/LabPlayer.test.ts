import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { tick } from "svelte";
import LabPlayer from "./LabPlayer.svelte";
import { PUBLISHED } from "$lib/lab/catalog.js";
import { embedFor } from "$lib/lab/embed.js";

const post = PUBLISHED.find((entry) => embedFor(entry.sourceUrl))!;
const project = PUBLISHED.find((entry) => entry.media)!;
const embed = embedFor(post.sourceUrl)!;

function say(source: Window | null, method: string, params: unknown = {}, origin = embed.origin) {
	const data = { "twttr.embed": { method: `twttr.private.${method}`, params: [params] } };
	window.dispatchEvent(new MessageEvent("message", { data, origin, source }));
	return tick();
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
	cleanup();
	vi.useRealTimers();
});

async function playing() {
	const view = render(LabPlayer, { entry: post });
	await fireEvent.click(view.getByRole("button", { name: /Play/ }));
	return { ...view, frame: view.container.querySelector("iframe")! };
}

describe("LabPlayer", () => {
	it("renders nothing from the publisher until Play is pressed", () => {
		const { container } = render(LabPlayer, { entry: post });
		expect(container.querySelector("iframe, script, img, video")).toBeNull();
		expect(container.innerHTML).not.toContain(new URL(embed.origin).host);
	});

	it("loads the player for the right post on click, sandboxed", async () => {
		const { frame, getByRole } = await playing();
		expect(frame.getAttribute("src")).toBe(embed.src);
		expect(frame.getAttribute("sandbox")).not.toContain("top-navigation");
		expect(getByRole("status")).toHaveTextContent(/Loading/);
	});

	it("shows and sizes the player when it reports in", async () => {
		const { frame, container } = await playing();
		await say(frame.contentWindow, "resize", { height: 700 });
		await say(frame.contentWindow, "rendered");
		expect(container.querySelector("[data-player]")).toHaveAttribute("data-player", "ready");
		expect(frame.style.height).toBe("700px");
		await vi.advanceTimersByTimeAsync(20_000);
		expect(container.querySelector("[data-player]")).toHaveAttribute("data-player", "ready");
	});

	it("ignores messages from another origin or window", async () => {
		const { frame, container } = await playing();
		await say(frame.contentWindow, "rendered", {}, "https://evil.example");
		await say(window, "rendered");
		expect(container.querySelector("[data-player]")).toHaveAttribute("data-player", "loading");
	});

	it("offers the original when the player says no, or says nothing", async () => {
		const refused = await playing();
		await say(refused.frame.contentWindow, "no_results");
		expect(refused.getByRole("link", { name: /View it on/ })).toHaveAttribute(
			"href",
			post.sourceUrl
		);
		refused.unmount();
		const silent = await playing();
		await vi.advanceTimersByTimeAsync(12_000);
		expect(silent.getByRole("status")).toHaveTextContent(/did not load/);
	});

	it("shows our licensed still, with its licence, and no Play", () => {
		const { container, queryByRole, getByRole } = render(LabPlayer, { entry: project });
		expect(container.querySelector("img")).toHaveAttribute("src", project.media!.src);
		expect(getByRole("link", { name: /licence/ })).toHaveAttribute(
			"href",
			project.media!.licenseUrl
		);
		expect(queryByRole("button", { name: /Play/ })).toBeNull();
	});
});
