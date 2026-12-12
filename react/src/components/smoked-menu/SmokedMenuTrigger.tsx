import { forwardRef } from "react";
import type { ButtonHTMLAttributes, KeyboardEvent, MouseEvent, ReactNode } from "react";
import { cn } from "../../utils.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { smokedMenuRootContext } from "./types.js";
import "./smoked-menu.css";

export interface SmokedMenuTriggerProps extends Omit<
	ButtonHTMLAttributes<HTMLButtonElement>,
	"className" | "children" | "type" | "id" | "aria-haspopup" | "aria-expanded" | "aria-controls"
> {
	/** The menu cannot be opened. */
	disabled?: boolean;
	/** The trigger's content: text and icons. */
	children?: ReactNode;
	/** Additional CSS classes on the button. */
	className?: string;
}

/**
 * The button that opens a `SmokedMenu`. Native `<button>` attributes and listeners go to
 * the button; its ARIA, `id` and `type` stay the component's.
 */
export const SmokedMenuTrigger = forwardRef<HTMLButtonElement, SmokedMenuTriggerProps>(
	function SmokedMenuTrigger(
		{ disabled = false, children, className = "", onClick, onKeyDown, style, ...rest },
		forwardedRef
	) {
		const ctx = smokedMenuRootContext.useRequired();
		const setRef = useComposedRefs<HTMLButtonElement>(forwardedRef, ctx.setTrigger);

		function handleClick(event: MouseEvent<HTMLButtonElement>) {
			if (disabled) return;
			if (ctx.open) ctx.close();
			else ctx.openWithFocus("first");
			onClick?.(event);
		}

		function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
			if (!disabled) {
				switch (event.key) {
					case "Enter":
					case " ":
					case "ArrowDown":
						event.preventDefault();
						ctx.openWithFocus("first");
						break;
					case "ArrowUp":
						event.preventDefault();
						ctx.openWithFocus("last");
						break;
				}
			}
			onKeyDown?.(event);
		}

		return (
			<button
				{...rest}
				ref={setRef}
				id={ctx.triggerId}
				type="button"
				disabled={disabled}
				className={cn("fancy-smoked-menu-trigger", className)}
				aria-haspopup="menu"
				aria-expanded={ctx.open}
				aria-controls={ctx.mounted ? ctx.contentId : undefined}
				data-state={ctx.open ? "open" : "closed"}
				style={
					ctx.triggerBox
						? { ...style, left: `${ctx.triggerBox.x}px`, top: `${ctx.triggerBox.y}px` }
						: style
				}
				onClick={handleClick}
				onKeyDown={handleKeyDown}
			>
				{children}
			</button>
		);
	}
);

SmokedMenuTrigger.displayName = "SmokedMenuTrigger";
