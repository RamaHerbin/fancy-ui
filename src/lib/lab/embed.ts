/**
 * The publisher's own player for a reference, derived from its source URL, so
 * an entry never repeats it. Building the descriptor requests nothing: the
 * iframe is created by LabPlayer when the visitor presses Play.
 *
 * Only the plain embed document is used, in a sandboxed iframe; no third-party
 * script ever runs in this page. It reports its state through postMessage,
 * read by `readEmbedMessage`.
 */

export interface Embed {
	/** Name of the site, for "Loads from …" and "View on …". */
	provider: string;
	/** Origin the iframe is served from, and the only one we listen to. */
	origin: string;
	src: string;
	/** Widest the player gets, in CSS px. */
	maxWidth: number;
}

const POST_ORIGIN = "https://platform.twitter.com";

/** The player for a source URL, or null when its site offers none we support. */
export function embedFor(sourceUrl: string): Embed | null {
	let url: URL;
	try {
		url = new URL(sourceUrl);
	} catch {
		return null;
	}
	if (url.protocol !== "https:") return null;
	const host = url.hostname.replace(/^www\./, "");
	const post = url.pathname.match(/^\/[A-Za-z0-9_]+\/status\/(\d+)\/?$/);
	if ((host === "x.com" || host === "twitter.com") && post) {
		return {
			provider: "X",
			origin: POST_ORIGIN,
			// `dnt`: asks the publisher not to use the view for personalisation.
			src: `${POST_ORIGIN}/embed/Tweet.html?id=${post[1]}&theme=dark&dnt=true`,
			maxWidth: 550,
		};
	}
	return null;
}

export type EmbedMessage =
	| { type: "ready" }
	| { type: "failed" }
	| { type: "resize"; height: number };

/** One message of the player's protocol, or null for anything else. */
export function readEmbedMessage(data: unknown): EmbedMessage | null {
	let body: unknown = data;
	if (typeof body === "string") {
		try {
			body = JSON.parse(body);
		} catch {
			return null;
		}
	}
	const call = (body as { "twttr.embed"?: { method?: unknown; params?: unknown } } | null)?.[
		"twttr.embed"
	];
	if (!call) return null;
	switch (call.method) {
		case "twttr.private.rendered":
			return { type: "ready" };
		case "twttr.private.no_results":
			return { type: "failed" };
		case "twttr.private.resize": {
			const height = (call.params as { height?: unknown }[] | undefined)?.[0]?.height;
			return typeof height === "number" && height > 0 && height < 4000
				? { type: "resize", height }
				: null;
		}
		default:
			return null;
	}
}
