import { forwardRef, useContext, useEffect, useRef } from "react";
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../../utils.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useEventCallback } from "../../internals/dom/use-event-callback.js";
import { useIsomorphicLayoutEffect } from "../../internals/dom/ssr.js";
import { SmokedAccordionItemCtx } from "./types.js";

/**
 * Native `<div>` attributes and listeners are forwarded to the region; `id`, `role`,
 * `hidden` and `aria-labelledby` stay the component's.
 */
export interface SmokedAccordionContentProps extends Omit<
	HTMLAttributes<HTMLDivElement>,
	"className" | "children" | "id" | "role" | "hidden"
> {
	/** Additional CSS classes, on the inner body (so its padding hides with the region). */
	className?: string;
	/** The item's content. */
	children?: ReactNode;
}

/** The region an item reveals. Closed content stays in the DOM, hidden until found. */
export const SmokedAccordionContent = forwardRef<HTMLDivElement, SmokedAccordionContentProps>(
	function SmokedAccordionContent({ className = "", children, ...rest }, forwardedRef) {
		const item = useContext(SmokedAccordionItemCtx);
		const open = item?.open ?? false;
		const elRef = useRef<HTMLDivElement | null>(null);
		const setRef = useComposedRefs<HTMLDivElement>(forwardedRef, elRef);

		// Find in page reaches text in a closed item: open it. React has no
		// `onBeforeMatch` prop, so the listener is attached natively.
		const onBeforeMatch = useEventCallback(() => {
			if (!open) item?.toggle();
		});
		useEffect(() => {
			const el = elRef.current;
			if (!el) return;
			el.addEventListener("beforematch", onBeforeMatch);
			return () => el.removeEventListener("beforematch", onBeforeMatch);
		}, [onBeforeMatch]);

		// React renders the `hidden` boolean as `hidden=""` (fully hidden), so the
		// keyword is set on the element before paint: closed content is then found
		// by find in page. Before hydration it is plain `hidden`, which only differs
		// for a visitor who searches before the script runs.
		useIsomorphicLayoutEffect(() => {
			const el = elRef.current;
			if (el && !open) el.setAttribute("hidden", "until-found");
		}, [open]);

		return (
			<div
				ref={setRef}
				{...rest}
				id={item?.contentId}
				// Only an open panel is a named region: a closed one would list as an empty landmark.
				role={open ? "region" : undefined}
				aria-labelledby={open ? item?.triggerId : undefined}
				hidden={open ? undefined : true}
				className="fancy-smoked-accordion-content"
				data-state={open ? "open" : "closed"}
			>
				<div
					className={cn(
						"fancy-smoked-accordion-body px-5 pb-5 text-sm leading-relaxed text-[color:var(--sg-ink-72)]",
						className
					)}
				>
					{children}
				</div>
			</div>
		);
	}
);

SmokedAccordionContent.displayName = "SmokedAccordionContent";
