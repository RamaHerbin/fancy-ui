import { forwardRef, useEffect, useMemo } from "react";
import type { ForwardedRef, HTMLAttributes, KeyboardEvent, ReactNode } from "react";
import { cn } from "../../utils.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useElementRef } from "../../internals/dom/use-element-ref.js";
import { useInertAttribute } from "../../internals/dom/use-inert-attribute.js";
import { useDismissable } from "../../internals/dismissable.js";
import { useMenuFocus } from "../../internals/menu.js";
import { useConstant } from "../../internals/dom/ssr.js";
import { createOpenSubs, handleMenuKey, ownsKey } from "./menu-keys.js";
import {
	smokedMenuLevelContext,
	smokedMenuRootContext,
	type SmokedMenuLevel,
	type SmokedMenuRootContext,
} from "./types.js";
import "./smoked-menu.css";

export interface SmokedMenuContentProps extends Omit<
	HTMLAttributes<HTMLDivElement>,
	"className" | "children" | "role" | "id" | "tabIndex"
> {
	/** Items, checkbox and radio items, labels, separators, groups and submenus. */
	children?: ReactNode;
	/** Accessible name of the menu. Without it the menu is named by the trigger. */
	label?: string;
	/** Additional CSS classes on the panel (set a width here). */
	className?: string;
}

/** The panel of a `SmokedMenu`: in the DOM while open, and while the glass retracts. */
export const SmokedMenuContent = forwardRef<HTMLDivElement, SmokedMenuContentProps>(
	function SmokedMenuContent(props, forwardedRef) {
		const root = smokedMenuRootContext.useRequired();
		if (!root.mounted) return null;
		return <Panel root={root} forwardedRef={forwardedRef} {...props} />;
	}
);

SmokedMenuContent.displayName = "SmokedMenuContent";

// Split out so the hooks run only while the panel is mounted, as the Svelte panel's
// actions and effects do.
function Panel({
	root,
	forwardedRef,
	children,
	label,
	className = "",
	onKeyDown,
	style,
	...rest
}: SmokedMenuContentProps & {
	root: SmokedMenuRootContext;
	forwardedRef: ForwardedRef<HTMLDivElement>;
}) {
	const [panel, setPanelNode] = useElementRef<HTMLDivElement>();
	const inertRef = useInertAttribute<HTMLDivElement>(!root.open);
	const setRef = useComposedRefs<HTMLDivElement>(
		forwardedRef,
		setPanelNode,
		root.setPanel,
		inertRef
	);

	const focus = useMenuFocus({ loop: root.loop });
	const subs = useConstant(createOpenSubs);

	const level = useMemo<SmokedMenuLevel>(
		() => ({
			focus,
			live: root.open,
			glow: root.glow,
			backdrop: root.backdrop,
			tone: root.tone,
			panel,
			closeAll: root.close,
			setActive: root.setActive,
			...subs,
		}),
		[focus, root.open, root.glow, root.backdrop, root.tone, panel, root.close, root.setActive, subs]
	);

	// Focus the first (or last) item once the items have registered. A menu reopened
	// while it still retracts is the same panel: focus moves in again.
	const { open, focusEdge } = root;
	useEffect(() => {
		if (!open || !panel) return;
		let cancelled = false;
		void Promise.resolve().then(() => {
			if (!cancelled) focus.moveToEdge(focusEdge);
		});
		return () => {
			cancelled = true;
		};
	}, [open, panel, focus, focusEdge]);

	useDismissable(panel, {
		onDismiss: () => root.close(),
		exclude: () => [root.triggerEl],
		active: root.open,
		keepFocus: true,
	});

	function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
		if (ownsKey(event.nativeEvent, panel)) {
			handleMenuKey(event.nativeEvent, focus, { onTab: () => root.close({ returnFocus: false }) });
		}
		onKeyDown?.(event);
	}

	return (
		<smokedMenuLevelContext.Provider value={level}>
			<div
				{...rest}
				ref={setRef}
				id={root.contentId}
				role="menu"
				aria-label={label}
				aria-labelledby={label ? undefined : root.triggerId}
				aria-orientation="vertical"
				tabIndex={-1}
				className={cn(
					"fancy-smoked-menu-panel w-max max-w-[calc(100vw-32px)] min-w-[12rem]",
					className
				)}
				data-state={root.open ? "open" : "closing"}
				data-side={root.side}
				data-placed={root.panelBox ? "" : undefined}
				style={
					root.panelBox
						? { ...style, left: `${root.panelBox.x}px`, top: `${root.panelBox.y}px` }
						: style
				}
				onKeyDown={handleKeyDown}
			>
				{children}
			</div>
		</smokedMenuLevelContext.Provider>
	);
}
