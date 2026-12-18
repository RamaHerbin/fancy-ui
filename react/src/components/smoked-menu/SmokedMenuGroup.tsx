import { forwardRef } from "react";
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../../utils.js";
import "./smoked-menu.css";

export interface SmokedMenuGroupProps extends Omit<
	HTMLAttributes<HTMLDivElement>,
	"role" | "className" | "children"
> {
	/** Accessible name of the group (pair it with a visible SmokedMenuLabel). */
	label?: string;
	/** Items. */
	children?: ReactNode;
	/** Additional CSS classes. */
	className?: string;
}

/** Items that belong together, announced as a group. */
export const SmokedMenuGroup = forwardRef<HTMLDivElement, SmokedMenuGroupProps>(
	function SmokedMenuGroup({ label, children, className = "", ...rest }, ref) {
		return (
			<div
				{...rest}
				ref={ref}
				role="group"
				aria-label={label}
				className={cn("fancy-smoked-menu-group", className)}
			>
				{children}
			</div>
		);
	}
);

SmokedMenuGroup.displayName = "SmokedMenuGroup";
