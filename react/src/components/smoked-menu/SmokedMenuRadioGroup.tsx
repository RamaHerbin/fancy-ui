import { forwardRef, useMemo } from "react";
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../../utils.js";
import { useControllable } from "../smoked-popover/use-controllable.js";
import { smokedMenuRadioContext, type SmokedMenuRadioContext } from "./types.js";
import "./smoked-menu.css";

export interface SmokedMenuRadioGroupProps extends Omit<
	HTMLAttributes<HTMLDivElement>,
	"role" | "className" | "children" | "defaultValue"
> {
	/** Value of the checked radio item (controlled). */
	value?: string;
	/** Value of the radio item checked at the start (uncontrolled). */
	defaultValue?: string;
	/** Called with the value of the radio item chosen. */
	onValueChange?: (value: string) => void;
	/** Accessible name of the group (pair it with a visible SmokedMenuLabel). */
	label?: string;
	/** `SmokedMenuRadioItem`s. */
	children?: ReactNode;
	/** Additional CSS classes. */
	className?: string;
}

/** A group of radio items, one of which is checked. */
export const SmokedMenuRadioGroup = forwardRef<HTMLDivElement, SmokedMenuRadioGroupProps>(
	function SmokedMenuRadioGroup(
		{ value: valueProp, defaultValue, onValueChange, label, children, className = "", ...rest },
		ref
	) {
		const [value, setValue] = useControllable<string | undefined>(
			valueProp,
			defaultValue,
			onValueChange as ((next: string | undefined) => void) | undefined
		);
		const context = useMemo<SmokedMenuRadioContext>(
			() => ({ value, select: (next) => setValue(next) }),
			[value, setValue]
		);
		return (
			<smokedMenuRadioContext.Provider value={context}>
				<div
					{...rest}
					ref={ref}
					role="group"
					aria-label={label}
					className={cn("fancy-smoked-menu-group", className)}
				>
					{children}
				</div>
			</smokedMenuRadioContext.Provider>
		);
	}
);

SmokedMenuRadioGroup.displayName = "SmokedMenuRadioGroup";
