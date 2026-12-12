import { forwardRef } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { SmokedMenuItemShell } from "./SmokedMenuItemShell.js";

export interface SmokedMenuItemProps extends Omit<
	ButtonHTMLAttributes<HTMLButtonElement>,
	"role" | "className" | "children" | "onSelect"
> {
	/** Called when the item is chosen, by a click or by Enter / Space. */
	onSelect?: () => void;
	/** Skipped by the keys and typeahead, inert to the pointer. */
	disabled?: boolean;
	/** `"destructive"` draws the row in rose, and lights the lens rose under it. */
	variant?: "default" | "destructive";
	/** Shortcut text shown at the end of the row. Display only: no key is bound. */
	shortcut?: string;
	/** Whether choosing the item closes the whole menu. */
	closeOnSelect?: boolean;
	/** Leading icon. */
	icon?: ReactNode;
	/** The item's label. */
	children?: ReactNode;
	/** Additional CSS classes on the row. */
	className?: string;
}

/** A plain action row. Native `<button>` attributes and listeners go to the row; `role`, `tabindex` and `disabled` stay the component's. */
export const SmokedMenuItem = forwardRef<HTMLButtonElement, SmokedMenuItemProps>(
	function SmokedMenuItem(
		{
			onSelect,
			disabled = false,
			variant = "default",
			shortcut,
			closeOnSelect = true,
			icon,
			children,
			className = "",
			...rest
		},
		ref
	) {
		return (
			<SmokedMenuItemShell
				{...rest}
				ref={ref}
				role="menuitem"
				disabled={disabled}
				variant={variant}
				shortcut={shortcut}
				closeOnSelect={closeOnSelect}
				icon={icon}
				className={className}
				onActivate={() => onSelect?.()}
			>
				{children}
			</SmokedMenuItemShell>
		);
	}
);

SmokedMenuItem.displayName = "SmokedMenuItem";
