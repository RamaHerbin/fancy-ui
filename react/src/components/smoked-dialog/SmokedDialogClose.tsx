import { forwardRef } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { SmokedButton, type SmokedButtonProps } from "../smoked-button/SmokedButton.js";
import { useSmokedDialogContext } from "./context.js";

/** SmokedButton props, without `href`: a Close is always a button. */
export type SmokedDialogCloseProps = Omit<SmokedButtonProps, "href"> & {
	/**
	 * The action that does harm (delete, discard). It glows rose, and in an alert dialog
	 * focus never starts on it.
	 */
	destructive?: boolean;
};

/** The press light of a destructive action: a rose outside the house hues. */
const DESTRUCTIVE_GLOW = "#fb7185";

/** A button that closes the dialog. The `ref` points at the `<button>`. */
export const SmokedDialogClose = forwardRef<HTMLButtonElement, SmokedDialogCloseProps>(
	function SmokedDialogClose({ destructive = false, glow, onClick, children, ...rest }, ref) {
		const ctx = useSmokedDialogContext("SmokedDialogClose");

		// The caller's handler runs first; preventDefault() in it keeps the dialog open.
		function handleClick(event: ReactMouseEvent<HTMLButtonElement & HTMLAnchorElement>) {
			(onClick as ((e: typeof event) => void) | undefined)?.(event);
			if (!event.defaultPrevented) ctx.setOpen(false);
		}

		return (
			<SmokedButton
				{...(rest as SmokedButtonProps)}
				ref={ref}
				glow={glow ?? (destructive ? DESTRUCTIVE_GLOW : "violet")}
				data-smoked-dialog-close=""
				data-destructive={destructive ? "" : undefined}
				onClick={handleClick}
			>
				{children}
			</SmokedButton>
		);
	}
);

SmokedDialogClose.displayName = "SmokedDialogClose";
