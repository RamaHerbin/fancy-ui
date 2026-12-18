import { cn } from "../../utils.js";
import "./smoked-menu.css";

export interface SmokedMenuSeparatorProps {
	/** Additional CSS classes. */
	className?: string;
}

/** A hairline etched into the glass. */
export function SmokedMenuSeparator({ className = "" }: SmokedMenuSeparatorProps) {
	return <div role="separator" className={cn("fancy-smoked-menu-separator", className)} />;
}

SmokedMenuSeparator.displayName = "SmokedMenuSeparator";
