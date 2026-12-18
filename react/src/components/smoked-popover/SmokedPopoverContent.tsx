import { forwardRef, useEffect, useRef } from "react";
import type { ForwardedRef, HTMLAttributes, ReactNode } from "react";
import { cn } from "../../utils.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useElementRef } from "../../internals/dom/use-element-ref.js";
import { useInertAttribute } from "../../internals/dom/use-inert-attribute.js";
import { useDismissable } from "../../internals/dismissable.js";
import { useFocusTrap } from "../../internals/focus-trap.js";
import { smokedPopoverContext, type SmokedPopoverContext } from "./types.js";
import "./smoked-popover.css";

export interface SmokedPopoverContentProps extends Omit<
	HTMLAttributes<HTMLDivElement>,
	"className" | "children" | "role" | "id" | "tabIndex"
> {
	/** The panel's content. */
	children?: ReactNode;
	/**
	 * Accessible name of the dialog. Without it the dialog is named by the
	 * trigger's text (`aria-labelledby`).
	 */
	label?: string;
	/** Additional CSS classes on the panel (set its width here). */
	className?: string;
}

/** The panel of a `SmokedPopover`: a dialog that is in the DOM while open and while the glass retracts. */
export const SmokedPopoverContent = forwardRef<HTMLDivElement, SmokedPopoverContentProps>(
	function SmokedPopoverContent({ children, label, className = "", style, ...rest }, forwardedRef) {
		const ctx = smokedPopoverContext.useRequired();
		if (!ctx.mounted) return null;
		return (
			<Panel
				ctx={ctx}
				label={label}
				className={className}
				style={style}
				rest={rest}
				forwardedRef={forwardedRef}
			>
				{children}
			</Panel>
		);
	}
);

SmokedPopoverContent.displayName = "SmokedPopoverContent";

// Split out so the hooks run only while the panel is mounted, as the Svelte panel's
// actions and effects do.
function Panel({
	ctx,
	label,
	className,
	style,
	rest,
	forwardedRef,
	children,
}: {
	ctx: SmokedPopoverContext;
	label?: string;
	className: string;
	style?: HTMLAttributes<HTMLDivElement>["style"];
	rest: Omit<HTMLAttributes<HTMLDivElement>, "className" | "children" | "style">;
	forwardedRef: ForwardedRef<HTMLDivElement>;
	children?: ReactNode;
}) {
	const [panel, setPanelNode] = useElementRef<HTMLDivElement>();
	const inertRef = useInertAttribute<HTMLDivElement>(!ctx.open);
	const setRef = useComposedRefs<HTMLDivElement>(
		forwardedRef,
		setPanelNode,
		ctx.setPanel,
		inertRef
	);

	// The trap moves focus in when the panel mounts. Focus going back to the trigger is
	// the root's job (it knows whether focus was in the panel when it closed).
	const trap = useFocusTrap(panel, { returnFocus: false });

	// A panel reopened while it is still retracting is the same element: move focus in again.
	const wasOpen = useRef(ctx.open);
	useEffect(() => {
		if (ctx.open && !wasOpen.current && panel) trap.rearm();
		wasOpen.current = ctx.open;
	}, [ctx.open, panel, trap]);

	useDismissable(panel, {
		onDismiss: ctx.close,
		escape: ctx.dismissible,
		outsideClick: ctx.dismissible,
		exclude: () => [ctx.triggerEl],
		active: ctx.open,
		keepFocus: ctx.dismissible,
	});

	return (
		<div
			{...rest}
			ref={setRef}
			id={ctx.contentId}
			role="dialog"
			aria-label={label}
			aria-labelledby={label ? undefined : ctx.triggerId}
			tabIndex={-1}
			className={cn(
				"fancy-smoked-popover-panel w-max max-w-[min(20rem,calc(100vw-32px))] px-[18px] py-4",
				className
			)}
			data-state={ctx.open ? "open" : "closing"}
			data-side={ctx.side}
			data-placed={ctx.panelBox ? "" : undefined}
			style={
				ctx.panelBox ? { ...style, left: `${ctx.panelBox.x}px`, top: `${ctx.panelBox.y}px` } : style
			}
		>
			{children}
		</div>
	);
}
