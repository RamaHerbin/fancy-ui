<script lang="ts" module>
	import type { Snippet } from "svelte";

	export interface SmokedMenuSubProps {
		/** A `SmokedMenuSubTrigger` and a `SmokedMenuSubContent`. */
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { getContext, onDestroy, setContext } from "svelte";
	import { createReducedMotion } from "../_internals/motion/media-query.svelte.js";
	import {
		SMOKED_MENU_CLOSE_INTENT_MS,
		SMOKED_MENU_SUB_RETRACT_MS,
		type SmokedMenuSubSide,
	} from "./smoked-menu-core.js";
	import {
		SMOKED_MENU_LEVEL_KEY,
		SMOKED_MENU_SUB_KEY,
		type SmokedMenuLevel,
		type SmokedMenuSubContext,
	} from "./types.js";

	let { children }: SmokedMenuSubProps = $props();

	// The level this submenu's row belongs to.
	const parent = getContext<SmokedMenuLevel>(SMOKED_MENU_LEVEL_KEY);
	const uid = $props.id();

	const reduced = createReducedMotion();
	$effect(() => reduced.start());

	let open = $state(false);
	let mounted = $state(false);
	let focusRequest = $state(0);
	let side = $state<SmokedMenuSubSide>("right");
	let triggerEl: HTMLElement | null = $state(null);
	let closeTimer: ReturnType<typeof setTimeout> | undefined;
	let retractTimer: ReturnType<typeof setTimeout> | undefined;
	let unregister: (() => void) | null = null;

	function openSub(focus: boolean): void {
		clearTimeout(closeTimer);
		clearTimeout(retractTimer);
		if (focus) focusRequest++;
		if (open) return;
		if (triggerEl) {
			parent.closeSiblingSubs(triggerEl);
			unregister = parent.registerOpenSub(triggerEl, () => closeSub(false));
		}
		open = true;
		mounted = true;
	}

	function closeSub(returnFocus: boolean): void {
		clearTimeout(closeTimer);
		if (!open) return;
		open = false;
		unregister?.();
		unregister = null;
		if (returnFocus) triggerEl?.focus();
		clearTimeout(retractTimer);
		if (reduced.current) mounted = false;
		else retractTimer = setTimeout(() => (mounted = false), SMOKED_MENU_SUB_RETRACT_MS);
	}

	// A parent level that closes takes its open submenu with it.
	$effect(() => {
		if (!parent.live && open) closeSub(false);
	});

	onDestroy(() => {
		clearTimeout(closeTimer);
		clearTimeout(retractTimer);
		unregister?.();
	});

	const context: SmokedMenuSubContext = {
		get open() {
			return open;
		},
		get mounted() {
			return mounted;
		},
		contentId: `${uid}-content`,
		triggerId: `${uid}-trigger`,
		get triggerEl() {
			return triggerEl;
		},
		get side() {
			return side;
		},
		get focusRequest() {
			return focusRequest;
		},
		get live() {
			return open && parent.live;
		},
		setTrigger(el) {
			triggerEl = el;
		},
		setSide(next) {
			side = next;
		},
		openSub,
		closeSub,
		keepOpen() {
			clearTimeout(closeTimer);
		},
		scheduleClose() {
			clearTimeout(closeTimer);
			closeTimer = setTimeout(() => closeSub(false), SMOKED_MENU_CLOSE_INTENT_MS);
		},
	};
	setContext(SMOKED_MENU_SUB_KEY, context);
</script>

{@render children?.()}
