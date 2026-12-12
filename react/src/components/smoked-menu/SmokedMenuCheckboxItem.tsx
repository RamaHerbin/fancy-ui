import { forwardRef } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { useControllable } from "../smoked-popover/use-controllable.js";
import { SmokedMenuItemShell } from "./SmokedMenuItemShell.js";

export interface SmokedMenuCheckboxItemProps extends Omit<
	ButtonHTMLAttributes<HTMLButtonElement>,
	"role" | "className" | "children" | "defaultChecked"
> {
	/** Whether the item is checked (controlled). */
	checked?: boolean;
	/** Whether the item starts checked (uncontrolled). */
	defaultChecked?: boolean;
	/** Called with the new value when the item is toggled. */
	onCheckedChange?: (checked: boolean) => void;
	/** Skipped by the keys and typeahead, inert to the pointer. */
	disabled?: boolean;
	/** Shortcut text shown at the end of the row. Display only. */
	shortcut?: string;
	/** Whether toggling closes the whole menu. Off by default: several can be set in one visit. */
	closeOnSelect?: boolean;
	/** The item's label. */
	children?: ReactNode;
	/** Additional CSS classes on the row. */
	className?: string;
}

/** A row that toggles a setting. Native `<button>` attributes and listeners go to the row. */
export const SmokedMenuCheckboxItem = forwardRef<HTMLButtonElement, SmokedMenuCheckboxItemProps>(
	function SmokedMenuCheckboxItem(
		{
			checked: checkedProp,
			defaultChecked = false,
			onCheckedChange,
			disabled = false,
			shortcut,
			closeOnSelect = false,
			children,
			className = "",
			...rest
		},
		ref
	) {
		const [checked, setChecked] = useControllable(checkedProp, defaultChecked, onCheckedChange);
		return (
			<SmokedMenuItemShell
				{...rest}
				ref={ref}
				role="menuitemcheckbox"
				indicator="check"
				checked={checked}
				disabled={disabled}
				shortcut={shortcut}
				closeOnSelect={closeOnSelect}
				className={className}
				onActivate={() => setChecked(!checked)}
			>
				{children}
			</SmokedMenuItemShell>
		);
	}
);

SmokedMenuCheckboxItem.displayName = "SmokedMenuCheckboxItem";
