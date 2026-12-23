import { describe, expect, it } from "vitest";
import { embedFor, readEmbedMessage } from "./embed.js";

describe("embedFor", () => {
	it("derives the player from a post URL, whatever the account name", () => {
		const embed = embedFor("https://x.com/someone/status/1234567890")!;
		const src = new URL(embed.src);
		expect(src.origin).toBe(embed.origin);
		expect(src.searchParams.get("id")).toBe("1234567890");
		expect(src.searchParams.get("dnt")).toBe("true");
		expect(embedFor("https://twitter.com/someone/status/1")?.provider).toBe("X");
	});

	it("offers nothing for other sites, other pages and look-alikes", () => {
		for (const url of [
			"https://example.com/someone/status/1",
			"https://x.com/someone",
			"https://x.com.example.com/someone/status/1",
			"http://x.com/someone/status/1",
			"https://x.com/someone/status/1abc",
			"not a url",
		]) {
			expect(embedFor(url), url).toBeNull();
		}
	});
});

describe("readEmbedMessage", () => {
	const call = (method: string, params: unknown[] = [{}]) => ({
		"twttr.embed": { jsonrpc: "2.0", method, params },
	});

	it("reads ready, failed and resize, as objects or as JSON", () => {
		expect(readEmbedMessage(call("twttr.private.rendered"))).toEqual({ type: "ready" });
		expect(readEmbedMessage(JSON.stringify(call("twttr.private.no_results")))).toEqual({
			type: "failed",
		});
		expect(readEmbedMessage(call("twttr.private.resize", [{ height: 654 }]))).toEqual({
			type: "resize",
			height: 654,
		});
	});

	it("ignores everything else", () => {
		for (const data of [
			null,
			undefined,
			"hello",
			42,
			{},
			call("twttr.private.initialized"),
			call("twttr.private.resize", [{ height: "9" }]),
			call("twttr.private.resize", [{ height: 1e9 }]),
			call("twttr.private.resize", []),
		]) {
			expect(readEmbedMessage(data)).toBeNull();
		}
	});
});
