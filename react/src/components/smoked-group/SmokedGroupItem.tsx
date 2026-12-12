import { forwardRef, useEffect } from "react";
import type { ButtonHTMLAttributes, FocusEvent, ReactNode } from "react";
import { cn } from "../../utils.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useElementRef } from "../../internals/dom/use-element-ref.js";
import { SmokedGroupCtx } from "./types.js";
import "./smoked-group.css";

interface OwnProps {
	/** Disables this item. It stays part of the glass body. */
	disabled?: boolean;
	/** Additional CSS classes. */
	className?: string;
	/** The item's label or icon. */
	children?: ReactNode;
}

/** Native `<button>` attributes and listeners are forwarded; `tabIndex` belongs to the group in toolbar mode. */
export type SmokedGroupItemProps = OwnProps &
	Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof OwnProps>;

const SIZES = {
	sm: "h-9 px-3.5 text-[13px]",
	md: "h-11 px-5 text-sm",
	lg: "h-14 px-7 text-base",
} as const;

/** One member of a SmokedGroup. Outside a group it is a plain button with its own CSS glass. */
export const SmokedGroupItem = forwardRef<HTMLButtonElement, SmokedGroupItemProps>(
	function SmokedGroupItem(
		{ disabled = false, className = "", children, type = "button", onFocus, ...rest },
		forwardedRef
	) {
		const group = SmokedGroupCtx.useOptional();
		const [el, elRef] = useElementRef<HTMLButtonElement>();
		const setRef = useComposedRefs<HTMLButtonElement>(forwardedRef, elRef);

		const size = group?.size ?? "md";
		const overflow = !group || (el ? group.isOverflow(el) : false);
		const tabIndex = group?.toolbar ? (el && group.isTabStop(el) ? 0 : -1) : rest.tabIndex;

		const register = group?.register;
		useEffect(() => {
			if (!register || !el) return;
			return register(el, disabled);
		}, [register, el, disabled]);

		const handleFocus = (event: FocusEvent<HTMLButtonElement>) => {
			if (el) group?.focused(el);
			onFocus?.(event);
		};

		return (
			<button
				ref={setRef}
				type={type}
				{...rest}
				className={cn(
					"fancy-smoked-group-item relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 font-medium tracking-tight whitespace-nowrap select-none",
					SIZES[size],
					className
				)}
				disabled={disabled}
				tabIndex={tabIndex}
				data-smoked-group-item=""
				data-glass-overflow={overflow ? "" : undefined}
				onFocus={handleFocus}
			>
				{children}
			</button>
		);
	}
);

SmokedGroupItem.displayName = "SmokedGroupItem";
