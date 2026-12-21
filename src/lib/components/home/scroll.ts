import { rafThrottle } from "$lib/fancy-ui/_internals/motion/raf.js";

function clamp(n: number) {
	return Math.max(0, Math.min(1, n));
}

/**
 * Measure the stationary frames together, then animate only their children.
 * No tween or per-frame loop: wheel, keyboard and restored scroll positions
 * all map to the same frame. CSS defaults to the finished pose.
 */
export function watchScroll(
	root: HTMLElement,
	render: Record<"ribbon" | "wordmark", (progress: number) => void>
) {
	const frames = Array.from(root.querySelectorAll<HTMLElement>("[data-scroll]"), (node) => ({
		node,
		type: node.dataset.scroll,
		last: -1,
		next: 0,
	}));

	function measure() {
		const viewport = window.innerHeight;
		if (!viewport) return;
		const scroll = window.scrollY;
		const remaining = document.documentElement.scrollHeight - viewport - scroll;

		for (const frame of frames) {
			const { top, height } = frame.node.getBoundingClientRect();
			const entered = viewport - top;
			if (frame.type === "wordmark") {
				// Let the last particles settle just before the legal links.
				frame.next = clamp(entered / Math.max(1, Math.min(height + 12, viewport * 0.92)));
				continue;
			}
			// Leave distant sections in their static layout. Prepare the entry
			// just outside the viewport, before any pixels become visible.
			if (entered < -100 || top + height < -100) {
				frame.next = frame.type === "ribbon" ? 0.5 : frame.type === "hero" ? 0 : 1;
				continue;
			}
			switch (frame.type) {
				case "hero":
					frame.next = clamp(-top / Math.max(1, height * 0.9));
					break;
				case "card":
					// Keep the cards already visible on first paint aligned through hydration.
					frame.next =
						top + scroll < viewport ? 1 : clamp(entered / Math.min(viewport * 0.32, 224));
					break;
				case "ribbon":
					frame.next = clamp(entered / (viewport + height));
					break;
				default: {
					// Limit the travel on tall screens. A short last section must
					// still settle by the bottom of the document.
					const distance = Math.min(viewport * 0.38, 330, entered + remaining);
					frame.next = distance > 0 ? clamp(entered / distance) : 1;
				}
			}
		}

		for (const frame of frames) {
			const { node, type, next, last } = frame;
			if (last === next) continue;
			frame.last = next;
			if (type === "ribbon" || type === "wordmark") render[type](next);
			else node.style.setProperty(type === "hero" ? "--depart" : "--enter", next.toFixed(4));
		}
	}

	const schedule = rafThrottle(measure);
	measure();
	window.addEventListener("scroll", schedule, { passive: true });
	window.addEventListener("resize", schedule);
	const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
	resize?.observe(root);

	return () => {
		resize?.disconnect();
		window.removeEventListener("scroll", schedule);
		window.removeEventListener("resize", schedule);
		schedule.cancel();
		for (const { node } of frames) {
			node.style.removeProperty("--enter");
			node.style.removeProperty("--depart");
		}
		render.ribbon(0.5);
		render.wordmark(1);
	};
}
