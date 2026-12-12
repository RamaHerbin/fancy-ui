import { forwardRef, useEffect } from "react";
import type { ComponentPropsWithoutRef } from "react";
import { cn } from "../../utils.js";
import { useSmokedDialogContext } from "./context.js";

export interface SmokedDialogDescriptionProps extends Omit<ComponentPropsWithoutRef<"p">, "id"> {
	/** Additional CSS classes. */
	className?: string;
}

/** The text under the title. It describes the dialog (`aria-describedby`). */
export const SmokedDialogDescription = forwardRef<
	HTMLParagraphElement,
	SmokedDialogDescriptionProps
>(function SmokedDialogDescription({ className = "", children, ...rest }, ref) {
	const ctx = useSmokedDialogContext("SmokedDialogDescription");
	// Registering only bumps a counter in the root: the effect reads nothing back.
	const { registerDescription } = ctx;
	useEffect(() => registerDescription(), [registerDescription]);

	return (
		<p
			{...rest}
			ref={ref}
			id={ctx.descriptionId}
			className={cn("text-[13.5px] leading-relaxed text-pretty text-[#f2f1ec]/72", className)}
		>
			{children}
		</p>
	);
});

SmokedDialogDescription.displayName = "SmokedDialogDescription";
