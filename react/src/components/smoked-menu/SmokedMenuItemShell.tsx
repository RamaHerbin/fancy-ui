import { forwardRef, useRef } from "react";
import type { ButtonHTMLAttributes, FocusEvent, MouseEvent, ReactNode } from "react";
import { cn } from "../../utils.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useMenuItemRef } from "../../internals/menu.js";
import { smokedMenuLevelContext } from "./types.js";
import "./smoked-menu.css";

/** Internal: the row every SmokedMenu item kind renders. */
export interface SmokedMenuItemShellProps extends Omit<
	ButtonHTMLAttributes<HTMLButtonElement>,
	"role" | "disabled" | "children" | "className"
> {
	role: "menuitem" | "menuitemcheckbox" | "menuitemradio";
	/** `aria-checked` for checkbox and radio items. */
	checked?: boolean;
	/** Leading mark drawn while checked. */
	indicator?: "check" | "dot";
	disabled?: boolean;
	variant?: "default" | "destructive";
	shortcut?: string;
	closeOnSelect?: boolean;
	onActivate?: () => void;
	icon?: ReactNode;
	trailing?: ReactNode;
	children?: ReactNode;
	className?: string;
}

export const SmokedMenuItemShell = forwardRef<HTMLButtonElement, SmokedMenuItemShellProps>(
	function SmokedMenuItemShell(
		{
			role,
			checked,
			indicator,
			disabled = false,
			variant = "default",
			shortcut,
			closeOnSelect = true,
			onActivate,
			icon,
			trailing,
			children,
			className = "",
			onClick,
			onMouseEnter,
			onFocus,
			...rest
		},
		forwardedRef
	) {
		const level = smokedMenuLevelContext.useRequired();
		const node = useRef<HTMLButtonElement | null>(null);
		const registerRef = useMenuItemRef(level.focus);
		const setRef = useComposedRefs<HTMLButtonElement>(forwardedRef, node, registerRef);

		function handleClick(event: MouseEvent<HTMLButtonElement>) {
			if (disabled) return;
			if (node.current) level.focus.focusItem(node.current);
			onActivate?.();
			if (closeOnSelect) level.closeAll();
			onClick?.(event);
		}

		// Real DOM focus is the highlight in a menu: hovering a row moves focus
		// onto it, so the pointer and the keys always agree on the active row.
		function handleMouseEnter(event: MouseEvent<HTMLButtonElement>) {
			if (!disabled && node.current) level.focus.focusItem(node.current);
			onMouseEnter?.(event);
		}

		function handleFocus(event: FocusEvent<HTMLButtonElement>) {
			level.setActive(node.current);
			onFocus?.(event);
		}

		return (
			<button
				{...rest}
				ref={setRef}
				type="button"
				role={role}
				tabIndex={-1}
				disabled={disabled}
				aria-disabled={disabled ? "true" : undefined}
				aria-checked={role === "menuitem" ? undefined : !!checked}
				data-variant={variant}
				data-state={role === "menuitem" ? undefined : checked ? "checked" : "unchecked"}
				className={cn("fancy-smoked-menu-item", className)}
				onClick={handleClick}
				onMouseEnter={handleMouseEnter}
				onFocus={handleFocus}
			>
				{indicator ? (
					<span className="fancy-smoked-menu-item-mark" aria-hidden="true">
						{checked && indicator === "check" ? (
							<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8">
								<path d="M3.5 8.4 6.6 11.4 12.5 4.8" strokeLinecap="round" strokeLinejoin="round" />
							</svg>
						) : checked ? (
							<i />
						) : null}
					</span>
				) : icon ? (
					<span className="fancy-smoked-menu-item-mark" aria-hidden="true">
						{icon}
					</span>
				) : null}
				<span className="fancy-smoked-menu-item-label">{children}</span>
				{shortcut ? (
					<kbd className="fancy-smoked-menu-item-shortcut" dir="ltr" aria-hidden="true">
						{shortcut}
					</kbd>
				) : null}
				{trailing}
			</button>
		);
	}
);

SmokedMenuItemShell.displayName = "SmokedMenuItemShell";
