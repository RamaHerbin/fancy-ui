import { forwardRef, useEffect, useRef } from "react";
import type { ButtonHTMLAttributes, KeyboardEvent, MouseEvent, ReactNode } from "react";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { SmokedMenuItemShell } from "./SmokedMenuItemShell.js";
import { isRtl } from "./menu-keys.js";
import { SMOKED_MENU_OPEN_INTENT_MS } from "./smoked-menu-core.js";
import { smokedMenuSubContext } from "./types.js";
import "./smoked-menu.css";

export interface SmokedMenuSubTriggerProps extends Omit<
	ButtonHTMLAttributes<HTMLButtonElement>,
	"role" | "className" | "children" | "id" | "aria-haspopup" | "aria-expanded" | "aria-controls"
> {
	/** Skipped by the keys and typeahead; the submenu cannot open. */
	disabled?: boolean;
	/** Leading icon. */
	icon?: ReactNode;
	/** The row's label. */
	children?: ReactNode;
	/** Additional CSS classes on the row. */
	className?: string;
}

/** The row that opens a submenu. Native `<button>` attributes and listeners go to the row; its ARIA, `id` and `role` stay the component's. */
export const SmokedMenuSubTrigger = forwardRef<HTMLButtonElement, SmokedMenuSubTriggerProps>(
	function SmokedMenuSubTrigger(
		{
			disabled = false,
			icon,
			children,
			className = "",
			onMouseEnter,
			onMouseLeave,
			onKeyDown,
			...rest
		},
		forwardedRef
	) {
		const sub = smokedMenuSubContext.useRequired();
		const node = useRef<HTMLButtonElement | null>(null);
		const setRef = useComposedRefs<HTMLButtonElement>(forwardedRef, node, sub.setTrigger);
		const intent = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
		useEffect(() => () => clearTimeout(intent.current), []);

		function handleEnter(event: MouseEvent<HTMLButtonElement>) {
			if (!disabled) {
				sub.keepOpen();
				clearTimeout(intent.current);
				intent.current = setTimeout(() => sub.openSub(false), SMOKED_MENU_OPEN_INTENT_MS);
			}
			onMouseEnter?.(event);
		}

		function handleLeave(event: MouseEvent<HTMLButtonElement>) {
			clearTimeout(intent.current);
			if (sub.open) sub.scheduleClose();
			onMouseLeave?.(event);
		}

		// The key toward the submenu opens it: Right, or Left in a right-to-left menu.
		function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
			if (!disabled && event.key === (isRtl(node.current) ? "ArrowLeft" : "ArrowRight")) {
				event.preventDefault();
				sub.openSub(true);
			}
			onKeyDown?.(event);
		}

		return (
			<SmokedMenuItemShell
				{...rest}
				ref={setRef}
				id={sub.triggerId}
				role="menuitem"
				disabled={disabled}
				icon={icon}
				closeOnSelect={false}
				className={className}
				aria-haspopup="menu"
				aria-expanded={sub.open}
				aria-controls={sub.mounted ? sub.contentId : undefined}
				data-open={sub.open ? "" : undefined}
				onActivate={() => sub.openSub(true)}
				onMouseEnter={handleEnter}
				onMouseLeave={handleLeave}
				onKeyDown={handleKeyDown}
				trailing={
					<svg
						className="fancy-smoked-menu-caret"
						data-side={sub.mounted ? sub.side : undefined}
						viewBox="0 0 16 16"
						fill="none"
						stroke="currentColor"
						strokeWidth="1.6"
						aria-hidden="true"
					>
						<path d="M6 3.5 10.5 8 6 12.5" strokeLinecap="round" strokeLinejoin="round" />
					</svg>
				}
			>
				{children}
			</SmokedMenuItemShell>
		);
	}
);

SmokedMenuSubTrigger.displayName = "SmokedMenuSubTrigger";
