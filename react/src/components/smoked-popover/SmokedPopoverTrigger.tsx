import { forwardRef } from "react";
import type { ButtonHTMLAttributes, MouseEvent, ReactNode } from "react";
import { cn } from "../../utils.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { smokedPopoverContext } from "./types.js";
import "./smoked-popover.css";

export interface SmokedPopoverTriggerProps extends Omit<
	ButtonHTMLAttributes<HTMLButtonElement>,
	"className" | "children" | "type" | "id" | "aria-haspopup" | "aria-expanded" | "aria-controls"
> {
	/** The trigger's content: text and icons, not another interactive control. */
	children?: ReactNode;
	/** Additional CSS classes on the button. */
	className?: string;
}

/**
 * The button that opens a `SmokedPopover`. Native `<button>` attributes and listeners go to
 * the button; its ARIA, `id` and `type` stay the component's.
 */
export const SmokedPopoverTrigger = forwardRef<HTMLButtonElement, SmokedPopoverTriggerProps>(
	function SmokedPopoverTrigger(
		{ children, className = "", onClick, style, ...rest },
		forwardedRef
	) {
		const ctx = smokedPopoverContext.useRequired();
		const setRef = useComposedRefs<HTMLButtonElement>(forwardedRef, ctx.setTrigger);

		function handleClick(event: MouseEvent<HTMLButtonElement>) {
			if (rest.disabled) return;
			ctx.toggle();
			onClick?.(event);
		}

		return (
			<button
				{...rest}
				ref={setRef}
				id={ctx.triggerId}
				type="button"
				className={cn("fancy-smoked-popover-trigger", className)}
				aria-haspopup="dialog"
				aria-expanded={ctx.open}
				aria-controls={ctx.mounted ? ctx.contentId : undefined}
				data-state={ctx.open ? "open" : "closed"}
				style={
					ctx.triggerBox
						? { ...style, left: `${ctx.triggerBox.x}px`, top: `${ctx.triggerBox.y}px` }
						: style
				}
				onClick={handleClick}
			>
				{children}
			</button>
		);
	}
);

SmokedPopoverTrigger.displayName = "SmokedPopoverTrigger";
