import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import LabCard from "./LabCard.svelte";
import { PUBLISHED } from "$lib/lab/catalog.js";
import { embedFor } from "$lib/lab/embed.js";

const goto = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock("$app/navigation", () => ({ goto }));

const post = PUBLISHED.find((entry) => embedFor(entry.sourceUrl))!;
const project = PUBLISHED.find((entry) => entry.media)!;

afterEach(() => {
	cleanup();
	goto.mockClear();
});

const props = (entry = post) => ({ entry, saved: false, onToggleSaved: vi.fn() });

describe("LabCard", () => {
	it("shows no media and names nothing it could request from another site", () => {
		for (const entry of PUBLISHED) {
			const { container, unmount } = render(LabCard, props(entry));
			expect(container.querySelector("iframe, img, video, script, link, object")).toBeNull();
			for (const attribute of ["src", "srcset", "href", "poster", "data"]) {
				for (const node of container.querySelectorAll(`[${attribute}]`)) {
					expect(node.getAttribute(attribute), entry.slug).toMatch(/^\/(?!\/)/);
				}
			}
			expect(container).toHaveTextContent(entry.creator);
			unmount();
		}
	});

	it("never nests interactive elements", () => {
		const { container } = render(LabCard, props());
		expect(container.querySelector("a a, a button, button a, button button")).toBeNull();
		expect(container.querySelector("h3 a")).toHaveAttribute("href", `/lab/${post.slug}`);
	});

	it("Play opens the page and asks for the player in history state, not in the URL", async () => {
		const { getByRole } = render(LabCard, props());
		await fireEvent.click(getByRole("link", { name: `Play ${post.title}` }));
		expect(goto).toHaveBeenCalledWith(`/lab/${post.slug}`, { state: { play: post.slug } });
	});

	it("leaves a modified click on Play to the browser", async () => {
		const { getByRole } = render(LabCard, props());
		const link = getByRole("link", { name: `Play ${post.title}` });
		link.addEventListener("click", (event) => event.preventDefault());
		await fireEvent.click(link, { metaKey: true });
		expect(goto).not.toHaveBeenCalled();
	});

	it("offers no Play for a source without a player", () => {
		const { queryByRole } = render(LabCard, props(project));
		expect(queryByRole("link", { name: /^Play/ })).toBeNull();
	});

	it("saves without navigating", async () => {
		const given = props();
		const { getByRole } = render(LabCard, given);
		await fireEvent.click(getByRole("button", { name: `Save ${post.title}` }));
		expect(given.onToggleSaved).toHaveBeenCalledWith(post);
		expect(goto).not.toHaveBeenCalled();
	});
});
