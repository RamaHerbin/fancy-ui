import { forwardRef } from "react";
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../../utils.js";
import "./smoked-menu.css";

export interface SmokedMenuLabelProps extends Omit<
	HTMLAttributes<HTMLDivElement>,
	"className" | "children"
> {
	/** The heading's text. */
	children?: ReactNode;
	/** Additional CSS classes. */
	className?: string;
}

/** A heading inside the menu: never focusable, skipped by the keys. */
export const SmokedMenuLabel = forwardRef<HTMLDivElement, SmokedMenuLabelProps>(
	function SmokedMenuLabel({ children, className = "", ...rest }, ref) {
		return (
			<div {...rest} ref={ref} className={cn("fancy-smoked-menu-label", className)}>
				{children}
			</div>
		);
	}
);

SmokedMenuLabel.displayName = "SmokedMenuLabel";
