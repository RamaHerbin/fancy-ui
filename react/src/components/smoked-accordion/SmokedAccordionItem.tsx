import { forwardRef, useContext, useEffect, useMemo, useState } from "react";
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../../utils.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import {
	SmokedAccordionCtx,
	SmokedAccordionItemCtx,
	type SmokedAccordionItemContext,
} from "./types.js";

export interface SmokedAccordionItemProps extends Omit<
	HTMLAttributes<HTMLDivElement>,
	"className" | "children"
> {
	/** This item's value: what the accordion's `value` holds while it is open. */
	value: string;
	/** Disables this item. Its trigger is skipped by the arrow keys. */
	disabled?: boolean;
	/** Additional CSS classes. */
	className?: string;
	/** A `SmokedAccordionTrigger` and a `SmokedAccordionContent`. */
	children?: ReactNode;
}

/** One item of a `SmokedAccordion`: it owns a tile of the glass. */
export const SmokedAccordionItem = forwardRef<HTMLDivElement, SmokedAccordionItemProps>(
	function SmokedAccordionItem(
		{ value, disabled = false, className = "", children, ...rest },
		forwardedRef
	) {
		const root = useContext(SmokedAccordionCtx);
		const [el, setEl] = useState<HTMLDivElement | null>(null);
		const setRef = useComposedRefs<HTMLDivElement>(forwardedRef, setEl);

		const open = root?.isOpen(value) ?? false;
		const isDisabled = (root?.disabled ?? false) || disabled;
		const overflow = !root || root.isOverflow(el);
		const register = root?.register;

		useEffect(() => {
			if (!register || !el) return;
			return register(el, isDisabled);
		}, [register, el, isDisabled]);

		const locked = root?.isLocked(value) ?? false;
		const triggerId = root?.triggerId(value) ?? `smoked-accordion-trigger-${value}`;
		const contentId = root?.contentId(value) ?? `smoked-accordion-content-${value}`;
		const toggle = root?.toggle;

		const item = useMemo<SmokedAccordionItemContext>(
			() => ({
				value,
				open,
				disabled: isDisabled,
				locked,
				triggerId,
				contentId,
				toggle() {
					if (!isDisabled) toggle?.(value);
				},
			}),
			[value, open, isDisabled, locked, triggerId, contentId, toggle]
		);

		return (
			<SmokedAccordionItemCtx.Provider value={item}>
				<div
					ref={setRef}
					{...rest}
					className={cn("fancy-smoked-accordion-item relative", className)}
					data-smoked-accordion-item=""
					data-state={open ? "open" : "closed"}
					data-disabled={isDisabled ? "" : undefined}
					data-glass-overflow={overflow ? "" : undefined}
				>
					{children}
				</div>
			</SmokedAccordionItemCtx.Provider>
		);
	}
);

SmokedAccordionItem.displayName = "SmokedAccordionItem";
