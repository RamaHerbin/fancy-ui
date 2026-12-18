import { forwardRef } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { SmokedMenuItemShell } from "./SmokedMenuItemShell.js";
import { smokedMenuRadioContext } from "./types.js";

export interface SmokedMenuRadioItemProps extends Omit<
	ButtonHTMLAttributes<HTMLButtonElement>,
	"role" | "className" | "children" | "value"
> {
	/** The value the group takes when this item is chosen. */
	value: string;
	/** Skipped by the keys and typeahead, inert to the pointer. */
	disabled?: boolean;
	/** Shortcut text shown at the end of the row. Display only. */
	shortcut?: string;
	/** Whether choosing closes the whole menu. Off by default. */
	closeOnSelect?: boolean;
	/** The item's label. */
	children?: ReactNode;
	/** Additional CSS classes on the row. */
	className?: string;
}

/** One choice of a `SmokedMenuRadioGroup`. Native `<button>` attributes and listeners go to the row. */
export const SmokedMenuRadioItem = forwardRef<HTMLButtonElement, SmokedMenuRadioItemProps>(
	function SmokedMenuRadioItem(
		{ value, disabled = false, shortcut, closeOnSelect = false, children, className = "", ...rest },
		ref
	) {
		const group = smokedMenuRadioContext.useOptional();
		return (
			<SmokedMenuItemShell
				{...rest}
				ref={ref}
				role="menuitemradio"
				indicator="dot"
				checked={group?.value === value}
				disabled={disabled}
				shortcut={shortcut}
				closeOnSelect={closeOnSelect}
				className={className}
				onActivate={() => group?.select(value)}
			>
				{children}
			</SmokedMenuItemShell>
		);
	}
);

SmokedMenuRadioItem.displayName = "SmokedMenuRadioItem";
