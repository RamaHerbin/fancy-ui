import { forwardRef, useEffect } from "react";
import type { ComponentPropsWithoutRef } from "react";
import { cn } from "../../utils.js";
import { useSmokedDialogContext } from "./context.js";

export interface SmokedDialogTitleProps extends Omit<ComponentPropsWithoutRef<"h2">, "id"> {
	/** Additional CSS classes. */
	className?: string;
}

/** The heading text. It names the dialog (`aria-labelledby`). */
export const SmokedDialogTitle = forwardRef<HTMLHeadingElement, SmokedDialogTitleProps>(
	function SmokedDialogTitle({ className = "", children, ...rest }, ref) {
		const ctx = useSmokedDialogContext("SmokedDialogTitle");
		// Registering only bumps a counter in the root: the effect reads nothing back.
		const { registerTitle } = ctx;
		useEffect(() => registerTitle(), [registerTitle]);

		return (
			<h2
				{...rest}
				ref={ref}
				id={ctx.titleId}
				className={cn(
					"text-[17px] leading-snug font-semibold tracking-tight text-balance",
					className
				)}
			>
				{children}
			</h2>
		);
	}
);

SmokedDialogTitle.displayName = "SmokedDialogTitle";
