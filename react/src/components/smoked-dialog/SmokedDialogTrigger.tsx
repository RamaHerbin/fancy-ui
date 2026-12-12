import { forwardRef, useEffect, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { SmokedButton, type SmokedButtonProps } from "../smoked-button/SmokedButton.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useSmokedDialogContext } from "./context.js";

/** SmokedButton props, without `href`: the trigger is always a button. */
export type SmokedDialogTriggerProps = Omit<SmokedButtonProps, "href">;

/** The button that opens the dialog. The `ref` points at the `<button>`. */
export const SmokedDialogTrigger = forwardRef<HTMLButtonElement, SmokedDialogTriggerProps>(
	function SmokedDialogTrigger({ onClick, children, ...rest }, forwardedRef) {
		const ctx = useSmokedDialogContext("SmokedDialogTrigger");
		const [el, setEl] = useState<HTMLElement | null>(null);
		const setRef = useComposedRefs<HTMLButtonElement | HTMLAnchorElement>(
			forwardedRef as React.Ref<HTMLButtonElement | HTMLAnchorElement>,
			setEl
		);
		const { setTrigger } = ctx;
		useEffect(() => {
			setTrigger(el);
			return () => setTrigger(null);
		}, [el, setTrigger]);

		// The caller's handler runs first; preventDefault() in it keeps the dialog shut.
		function handleClick(event: ReactMouseEvent<HTMLButtonElement & HTMLAnchorElement>) {
			(onClick as ((e: typeof event) => void) | undefined)?.(event);
			if (!event.defaultPrevented) ctx.setOpen(true);
		}

		return (
			<SmokedButton
				{...(rest as SmokedButtonProps)}
				ref={setRef}
				aria-haspopup="dialog"
				aria-expanded={ctx.open}
				aria-controls={ctx.open ? ctx.contentId : undefined}
				onClick={handleClick}
			>
				{children}
			</SmokedButton>
		);
	}
);

SmokedDialogTrigger.displayName = "SmokedDialogTrigger";
