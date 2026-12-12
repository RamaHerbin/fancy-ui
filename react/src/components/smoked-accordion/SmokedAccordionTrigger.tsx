import { forwardRef, useContext } from "react";
import type { ButtonHTMLAttributes, KeyboardEvent, MouseEvent, ReactNode } from "react";
import { cn } from "../../utils.js";
import { SmokedAccordionCtx, SmokedAccordionItemCtx } from "./types.js";

/**
 * Native `<button>` attributes and listeners are forwarded to the button; `id`, `type`,
 * `disabled`, `aria-expanded` and `aria-controls` stay the component's.
 */
export interface SmokedAccordionTriggerProps extends Omit<
	ButtonHTMLAttributes<HTMLButtonElement>,
	"className" | "children" | "id" | "type" | "disabled"
> {
	/** Additional CSS classes, on the button. */
	className?: string;
	/** The trigger's label. */
	children?: ReactNode;
}

/** The heading and button that open or close an item. */
export const SmokedAccordionTrigger = forwardRef<HTMLButtonElement, SmokedAccordionTriggerProps>(
	function SmokedAccordionTrigger(
		{ className = "", children, onClick, onKeyDown, ...rest },
		forwardedRef
	) {
		const root = useContext(SmokedAccordionCtx);
		const item = useContext(SmokedAccordionItemCtx);

		const open = item?.open ?? false;
		const disabled = item?.disabled ?? false;
		// The open item of a single accordion that may not collapse stays focusable
		// and says so, rather than turning disabled.
		const locked = item?.locked ?? false;

		function handleClick(event: MouseEvent<HTMLButtonElement>) {
			onClick?.(event);
			if (!event.defaultPrevented) item?.toggle();
		}

		function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
			if (disabled) return;
			if (root?.navigate(event.currentTarget, event.key)) event.preventDefault();
			onKeyDown?.(event);
		}

		return (
			<div
				role="heading"
				aria-level={root?.headingLevel ?? 3}
				className="fancy-smoked-accordion-heading m-0 flex"
			>
				<button
					ref={forwardedRef}
					{...rest}
					type="button"
					id={item?.triggerId}
					aria-expanded={open}
					aria-controls={item?.contentId}
					aria-disabled={locked ? "true" : rest["aria-disabled"]}
					disabled={disabled}
					className={cn(
						"fancy-smoked-accordion-trigger relative flex min-h-14 flex-1 cursor-pointer items-center justify-between gap-4 px-5 py-4 text-start text-[15px] font-medium tracking-tight select-none",
						className
					)}
					data-smoked-accordion-trigger=""
					data-state={open ? "open" : "closed"}
					onClick={handleClick}
					onKeyDown={handleKeyDown}
				>
					<span className="min-w-0 flex-1">{children}</span>
					<svg
						className="fancy-smoked-accordion-chevron size-4 shrink-0"
						viewBox="0 0 16 16"
						fill="none"
						stroke="currentColor"
						strokeWidth="1.5"
						strokeLinecap="round"
						strokeLinejoin="round"
						aria-hidden="true"
						focusable="false"
					>
						<path d="m4 6 4 4 4-4" />
					</svg>
				</button>
			</div>
		);
	}
);

SmokedAccordionTrigger.displayName = "SmokedAccordionTrigger";
