<script lang="ts" module>
	import type { GlassTone } from "../_internals/glass/glass-engine.js";
	import type { HTMLInputAttributes } from "svelte/elements";
	import type { GlassBackdrop } from "../_internals/glass/glass-engine.js";
	import type { SmokedSearchFilter, SmokedSearchItem } from "./smoked-search-core.js";

	export type { SmokedSearchFilter, SmokedSearchItem };

	export interface SmokedSearchOwnProps {
		/** Everything that can be found. */
		items?: SmokedSearchItem[];
		/** The text in the field; bindable. */
		query?: string;
		/** The value of the last item picked; bindable. */
		value?: string;
		/** Called with the item picked (Enter on the active row, or a click). */
		onSelect?: (item: SmokedSearchItem) => void;
		/**
		 * Which items match a non-blank query. Default: the label contains the query, ignoring
		 * case. Pass `() => true` when `items` already holds the results of a remote search.
		 */
		filter?: SmokedSearchFilter;
		/** Shown while the field is empty. */
		placeholder?: string;
		/** Shown in the field and announced when a query matches nothing. */
		emptyText?: string;
		/** Results are on their way: the field shows a quiet pulse and the list is `aria-busy`. */
		loading?: boolean;
		/** Delay before typing filters the results, ms. `0` filters on every keystroke. */
		debounceMs?: number;
		/** Press-light colour: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
		glow?: string;
		/**
		 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
		 * `"auto"`: picked from what is behind the glass, again when the theme changes.
		 */
		tone?: GlassTone;
		/**
		 * What the glass shows through: `"none"` (flat smoke), `"page"` (the live page behind
		 * it), an `<img>` or `<canvas>` on the page, a detached image/canvas/bitmap, or a provider.
		 */
		backdrop?: GlassBackdrop;
		/** Accessible name, for a field with no visible label next to it. */
		label?: string;
		/** Native `name` of the text field, read on form submission (the query is submitted). */
		name?: string;
		/** Element id of the text field. Overridden by a surrounding FormField's own `controlId`. */
		id?: string;
		/** Blocks focus and typing. Overridden by a surrounding FormField. */
		disabled?: boolean;
		/** Additional CSS classes on the root (set the width here). */
		class?: string;
		/** The native `<input>`. */
		ref?: HTMLInputElement | null;
	}

	/** Own props plus native `<input>` attributes; the rest go to the `<input>`. */
	export type SmokedSearchProps = SmokedSearchOwnProps &
		Omit<HTMLInputAttributes, keyof SmokedSearchOwnProps | "type" | "value" | "role">;
</script>

<script lang="ts">
	import { onDestroy, untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import { getField } from "../_internals/field.svelte.js";
	import { mergeIds } from "../_internals/merge-ids.js";
	import { createListbox } from "../_internals/listbox.svelte.js";
	import { createReducedMotion } from "../_internals/motion/media-query.svelte.js";
	import {
		attachGlass,
		type GlassShape,
		type GlassView,
	} from "../_internals/glass/glass-engine.js";
	import {
		SMOKED_SEARCH_LENS_DAMPING,
		SMOKED_SEARCH_LENS_FREQUENCY,
		SMOKED_SEARCH_POUR_DAMPING,
		SMOKED_SEARCH_POUR_FREQUENCY,
		SMOKED_SEARCH_RETRACT_MS,
		smokedSearchDefaultFilter,
		smokedSearchLayout,
		smokedSearchLensRect,
		smokedSearchMatch,
		smokedSearchMessage,
		smokedSearchPanelHeight,
		smokedSearchResults,
		smokedSearchSide,
		type SmokedSearchSide,
	} from "./smoked-search-core.js";

	let {
		items = [],
		query = $bindable(""),
		value = $bindable(),
		onSelect,
		filter = smokedSearchDefaultFilter,
		placeholder = "Search",
		emptyText = "No results",
		loading = false,
		debounceMs = 0,
		glow = "violet",
		tone = "auto",
		backdrop = "none",
		label,
		name,
		id,
		disabled = false,
		class: className = "",
		ref = $bindable(null),
		oninput,
		onfocus,
		onblur,
		onkeydown,
		"aria-describedby": consumerDescribedBy,
		"aria-label": consumerAriaLabel,
		"aria-labelledby": consumerLabelledBy,
		...rest
	}: SmokedSearchProps = $props();

	const field = getField();
	const uid = $props.id();
	const listId = `${uid}-list`;
	const effectiveId = $derived(field?.controlId ?? id ?? `${uid}-input`);
	const effectiveDisabled = $derived(field?.disabled ?? disabled);
	const describedBy = $derived(mergeIds(field?.describedBy, consumerDescribedBy));

	let host: HTMLDivElement;
	let canvas: HTMLCanvasElement;
	let fieldEl: HTMLDivElement;
	let list: HTMLDivElement | undefined = $state();
	let view: GlassView | null = $state.raw(null);
	let fieldShape: GlassShape | null = null;
	let fieldShapeY = 0;
	let panelShape: GlassShape | null = null;
	let lensShape: GlassShape | null = null;
	let layoutTick = $state(0);
	let scrollTick = $state(0);

	// The query the results are computed from: `query` itself, or `query` once
	// typing has paused for `debounceMs`.
	let applied = $state(untrack(() => query ?? ""));
	let debounceTimer: ReturnType<typeof setTimeout> | undefined;
	// While an input method is composing, the text in the field is not final:
	// it does not filter until the composition ends.
	let composing = $state(false);
	$effect(() => {
		const q = query ?? "";
		const ms = debounceMs;
		if (composing) return;
		clearTimeout(debounceTimer);
		if (!(ms > 0)) {
			applied = q;
			return;
		}
		debounceTimer = setTimeout(() => (applied = q), ms);
		return () => clearTimeout(debounceTimer);
	});

	let focused = $state(false);
	let dismissed = $state(false);
	let browsing = $state(false);

	const results = $derived(
		smokedSearchResults(items, applied, filter ?? smokedSearchDefaultFilter)
	);
	const open = $derived(
		focused &&
			!dismissed &&
			!effectiveDisabled &&
			results.length > 0 &&
			(applied.trim() !== "" || browsing)
	);

	// The panel stays mounted while the glass retracts, then leaves.
	let mounted = $state(false);
	let side: SmokedSearchSide = $state("bottom");
	let retractTimer: ReturnType<typeof setTimeout> | undefined;
	const panelHeight = $derived(smokedSearchPanelHeight(results));
	// Rows stay on screen while the panel retracts, frozen as they were.
	let shown = $state.raw<typeof results>([]);
	$effect(() => {
		if (open) shown = results;
	});

	const reduced = createReducedMotion();
	$effect(() => reduced.start());

	$effect(() => {
		if (open) {
			untrack(() => {
				clearTimeout(retractTimer);
				if (!mounted) {
					// Choose the side once per opening, from where the field is now.
					const r = fieldEl?.getBoundingClientRect();
					side = r
						? smokedSearchSide({ top: r.top, bottom: r.bottom }, window.innerHeight, panelHeight)
						: "bottom";
					mounted = true;
				}
			});
		} else if (untrack(() => mounted)) {
			clearTimeout(retractTimer);
			const ms = untrack(() => (view && !reduced.current ? SMOKED_SEARCH_RETRACT_MS : 0));
			if (ms === 0) mounted = false;
			else retractTimer = setTimeout(() => (mounted = false), ms);
		}
	});

	const listbox = createListbox({
		count: () => results.length,
		enabled: (i) => !results[i]?.disabled,
		onActiveChange: (i) => scrollIntoView(i),
		loop: true,
	});
	onDestroy(() => {
		listbox.destroy();
		clearTimeout(retractTimer);
		clearTimeout(debounceTimer);
	});

	// A new set of results starts with nothing active: Enter right after typing
	// never picks a row the user did not move to.
	$effect(() => {
		void results;
		untrack(() => listbox.setActive(-1));
	});

	const active = $derived(open ? listbox.activeIndex : -1);
	const message = $derived(
		smokedSearchMessage({
			open,
			count: results.length,
			query: applied,
			loading,
			emptyText,
		})
	);
	const showEmpty = $derived(focused && !loading && applied.trim() !== "" && results.length === 0);

	// The list is named like the field: by `label`, the consumer's own name, a
	// FormField label, or else the field's `<label>`, read when the list mounts.
	const listLabelledBy = $derived(
		label || consumerAriaLabel ? undefined : (consumerLabelledBy ?? field?.labelId)
	);
	const listLabel = $derived.by(() => {
		if (label || consumerAriaLabel) return label ?? consumerAriaLabel;
		if (listLabelledBy || !mounted) return undefined;
		return untrack(() => ref?.labels?.[0]?.textContent?.trim() || undefined);
	});

	function optionId(i: number): string {
		return `${uid}-option-${i}`;
	}

	function rowAt(i: number): HTMLElement | null {
		const el = list?.ownerDocument.getElementById(optionId(i));
		return el && list?.contains(el) ? el : null;
	}

	function scrollIntoView(i: number): void {
		const row = i >= 0 ? rowAt(i) : null;
		if (!list || !row) return;
		const top = row.offsetTop;
		const bottom = top + row.offsetHeight;
		const pad = 6;
		if (top - pad < list.scrollTop) list.scrollTop = top - pad;
		else if (bottom + pad > list.scrollTop + list.clientHeight)
			list.scrollTop = bottom + pad - list.clientHeight;
	}

	// An arrow key that opens the list makes a row active before the list is
	// mounted: bring that row into view once it is.
	$effect(() => {
		if (!list) return;
		untrack(() => scrollIntoView(listbox.activeIndex));
	});

	// ---- glass ---------------------------------------------------------------

	$effect(() => {
		const h = host;
		if (!h || !canvas) return;
		const v = untrack(() =>
			attachGlass({ tone, host: h, canvas, backdrop, reducedMotion: reduced.current })
		);
		if (!v) return;
		const ro =
			typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => layoutTick++);
		ro?.observe(h);
		view = v;
		return () => {
			ro?.disconnect();
			view = null;
			fieldShape = panelShape = lensShape = null;
			v.detach();
		};
	});

	$effect(() => {
		view?.update({ tone, backdrop, reducedMotion: reduced.current });
	});

	const layout = $derived.by(() => {
		void layoutTick;
		return smokedSearchLayout({
			width: host?.offsetWidth ?? 0,
			fieldHeight: fieldEl?.offsetHeight ?? 44,
			panelHeight: open ? panelHeight : smokedSearchPanelHeight(shown),
			side,
			mounted,
			open,
		});
	});

	// Field and panel: two bodies joined by the smooth union.
	$effect(() => {
		const v = view;
		const l = layout;
		const g = glow;
		const isMounted = mounted;
		const el = list;
		if (!v) return;
		untrack(() => {
			const fieldSpec = {
				kind: "body" as const,
				rect: l.field,
				radius: l.field.height / 2,
				glow: g,
				swell: true,
				press: false,
			};
			// The field never moves on screen, but it moves inside the host when
			// the panel opens above it: re-add it there rather than animate it.
			if (fieldShape && fieldShapeY !== l.field.y) {
				fieldShape.remove();
				fieldShape = null;
			}
			if (fieldShape) fieldShape.update(fieldSpec);
			else fieldShape = v.addShape(fieldEl, fieldSpec);
			fieldShapeY = l.field.y;
			syncRim();

			if (isMounted && el) {
				const spec = {
					kind: "body" as const,
					rect: l.panel,
					radius: 20,
					glow: g,
					swell: false,
					press: true,
					layoutFrequency: SMOKED_SEARCH_POUR_FREQUENCY,
					layoutDamping: SMOKED_SEARCH_POUR_DAMPING,
				};
				if (panelShape) panelShape.update(spec);
				else {
					// Added as a sliver inside the field, then poured out.
					const closed = smokedSearchLayout({
						width: l.field.width,
						fieldHeight: l.field.height,
						panelHeight: 0,
						side,
						mounted: false,
						open: false,
					}).panel;
					panelShape = v.addShape(el, { ...spec, rect: { ...closed, y: closed.y + l.field.y } });
					panelShape.update(spec);
				}
			} else if (panelShape) {
				panelShape.remove();
				panelShape = null;
			}
		});
	});

	// The active row is a raised lens that slides between rows.
	$effect(() => {
		const v = view;
		const i = active;
		const l = layout;
		const g = glow;
		void scrollTick;
		if (!v) return;
		untrack(() => {
			const row = i >= 0 && list ? rowAt(i) : null;
			const rect =
				row && list
					? smokedSearchLensRect(
							{
								x: row.offsetLeft,
								y: row.offsetTop,
								width: row.offsetWidth,
								height: row.offsetHeight,
							},
							l.panel,
							list.scrollTop
						)
					: null;
			if (!rect) {
				lensShape?.remove();
				lensShape = null;
				return;
			}
			const spec = {
				kind: "lens" as const,
				rect,
				radius: 12,
				glow: g,
				swell: false,
				press: false,
				layoutFrequency: SMOKED_SEARCH_LENS_FREQUENCY,
				layoutDamping: SMOKED_SEARCH_LENS_DAMPING,
			};
			if (lensShape) lensShape.update(spec);
			else lensShape = v.addShape(null, spec);
		});
	});

	let pointerInside = false;
	function syncRim(): void {
		fieldShape?.hover(focused || pointerInside);
	}
	$effect(() => {
		void focused;
		untrack(syncRim);
	});

	// ---- behaviour -----------------------------------------------------------

	function select(item: (typeof results)[number] | undefined): void {
		if (!item || item.disabled) return;
		value = item.value;
		query = item.label;
		applied = item.label;
		clearTimeout(debounceTimer);
		dismissed = true;
		browsing = false;
		onSelect?.(item);
	}

	function handleInput(event: Event & { currentTarget: HTMLInputElement }): void {
		if (effectiveDisabled) return;
		query = event.currentTarget.value;
		if (!composing) {
			dismissed = false;
			browsing = false;
		}
		oninput?.(event);
	}

	function handleCompositionEnd(
		event: CompositionEvent & { currentTarget: HTMLInputElement }
	): void {
		composing = false;
		if (effectiveDisabled) return;
		query = event.currentTarget.value;
		dismissed = false;
		browsing = false;
	}

	function handleFocus(event: FocusEvent & { currentTarget: HTMLInputElement }): void {
		focused = true;
		dismissed = false;
		onfocus?.(event);
	}

	function handleBlur(event: FocusEvent & { currentTarget: HTMLInputElement }): void {
		focused = false;
		browsing = false;
		onblur?.(event);
	}

	function openFrom(edge: "first" | "last"): void {
		dismissed = false;
		browsing = true;
		if (results.length > 0) listbox.moveToEdge(edge);
	}

	function handleKeydown(event: KeyboardEvent & { currentTarget: HTMLInputElement }): void {
		if (!effectiveDisabled) handleOwnKey(event);
		onkeydown?.(event);
	}

	function handleOwnKey(event: KeyboardEvent): void {
		// Keys that drive an input method's candidates belong to it, Enter included.
		if (event.isComposing || event.keyCode === 229) return;
		switch (event.key) {
			case "ArrowDown":
				event.preventDefault();
				if (open) listbox.move(1);
				else openFrom("first");
				break;
			case "ArrowUp":
				event.preventDefault();
				if (open) listbox.move(-1);
				else openFrom("last");
				break;
			case "Home":
			case "End":
				// Inside the list they move the active row; otherwise the caret.
				if (open && listbox.activeIndex >= 0) {
					event.preventDefault();
					listbox.moveToEdge(event.key === "Home" ? "first" : "last");
				}
				break;
			case "Enter":
				if (open && listbox.activeIndex >= 0) {
					event.preventDefault();
					select(results[listbox.activeIndex]);
				}
				break;
			case "Escape":
				// First Escape closes the list, the next one empties the field.
				if (open) {
					event.preventDefault();
					event.stopPropagation();
					dismissed = true;
					browsing = false;
				} else if (query) {
					event.preventDefault();
					event.stopPropagation();
					query = "";
					applied = "";
				}
				break;
		}
	}
</script>

<div
	class={cn("fancy-smoked-search relative block h-11 w-full text-sm", className)}
	data-state={open ? "open" : "closed"}
>
	<div
		bind:this={host}
		class="fancy-smoked-search-host"
		data-glass-host=""
		data-glass-tone={tone === "auto" ? undefined : tone}
		data-side={side}
		data-mounted={mounted ? "" : undefined}
		data-disabled={effectiveDisabled ? "" : undefined}
	>
		<canvas
			bind:this={canvas}
			class="fancy-smoked-search-canvas"
			aria-hidden="true"
			data-glass-canvas=""
		></canvas>
		<div
			bind:this={fieldEl}
			class="fancy-smoked-search-field"
			onpointerenter={() => {
				pointerInside = true;
				setTimeout(syncRim);
			}}
			onpointerleave={() => {
				pointerInside = false;
				// After the engine's own leave handler, which drops the hover.
				setTimeout(syncRim);
			}}
		>
			<!-- Invisible marks at both ends of the text: the engine keeps its
			     contrast floor under text, and an input has no text node. -->
			<span class="fancy-smoked-search-ink" aria-hidden="true"><span>.</span><span>.</span></span>
			<svg
				class="fancy-smoked-search-icon"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				aria-hidden="true"
			>
				<circle cx="11" cy="11" r="7" />
				<line x1="20.5" y1="20.5" x2="16" y2="16" />
			</svg>
			<input
				{...rest}
				bind:this={ref}
				type="text"
				role="combobox"
				id={effectiveId}
				{name}
				{placeholder}
				value={query}
				disabled={effectiveDisabled}
				autocomplete="off"
				aria-label={field?.labelId ? undefined : (label ?? consumerAriaLabel)}
				aria-labelledby={consumerLabelledBy}
				aria-describedby={describedBy}
				aria-expanded={open}
				aria-haspopup="listbox"
				aria-autocomplete="list"
				aria-controls={mounted ? listId : undefined}
				aria-activedescendant={active >= 0 ? optionId(active) : undefined}
				aria-busy={loading ? "true" : undefined}
				class="fancy-smoked-search-input"
				oninput={handleInput}
				onfocus={handleFocus}
				onblur={handleBlur}
				onkeydown={handleKeydown}
				oncompositionstart={(e) => {
					composing = true;
					rest.oncompositionstart?.(e);
				}}
				oncompositionend={(e) => {
					handleCompositionEnd(e);
					rest.oncompositionend?.(e);
				}}
			/>
			{#if loading}
				<span class="fancy-smoked-search-pulse" aria-hidden="true"><i></i><i></i><i></i></span>
			{:else if showEmpty}
				<span class="fancy-smoked-search-empty" aria-hidden="true">{emptyText}</span>
			{/if}
		</div>
		{#if mounted}
			<div
				bind:this={list}
				id={listId}
				role="listbox"
				aria-label={listLabel}
				aria-labelledby={listLabelledBy}
				aria-busy={loading ? "true" : undefined}
				tabindex="-1"
				class="fancy-smoked-search-list"
				style:height="{open ? panelHeight : smokedSearchPanelHeight(shown)}px"
				data-state={open ? "open" : "closing"}
				inert={!open}
				onmousedown={(e) => e.preventDefault()}
				onscroll={() => scrollTick++}
			>
				{#each open ? results : shown as item, i (item.value)}
					{@const match = smokedSearchMatch(item.label, applied)}
					<!-- svelte-ignore a11y_click_events_have_key_events (the input drives the rows) -->
					<div
						id={optionId(i)}
						role="option"
						tabindex="-1"
						aria-selected={i === active}
						aria-disabled={item.disabled ? "true" : undefined}
						class="fancy-smoked-search-option"
						data-active={i === active ? "" : undefined}
						data-selected={item.value === value ? "" : undefined}
						data-tall={item.description ? "" : undefined}
						onpointermove={() => {
							if (i !== listbox.activeIndex) listbox.setActive(i);
						}}
						onclick={() => select(item)}
					>
						<span class="fancy-smoked-search-label">
							{#if match}{item.label.slice(0, match.start)}<mark
									>{item.label.slice(match.start, match.end)}</mark
								>{item.label.slice(match.end)}{:else}{item.label}{/if}
						</span>
						{#if item.description}
							<span class="fancy-smoked-search-description">{item.description}</span>
						{/if}
					</div>
				{/each}
			</div>
		{/if}
	</div>
	<div class="fancy-smoked-search-status" role="status" aria-live="polite">{message}</div>
</div>

<style>
	/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
	   sets its color-scheme, so they follow the tone the engine resolved; before
	   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
	.fancy-smoked-search {
		--sg-edge-14: light-dark(rgb(23 23 28 / 0.12), rgb(242 241 236 / 0.14));
		--sg-edge-top-16: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.16));
		--sg-halo-50: light-dark(rgb(255 255 255 / 0.72), rgb(16 16 20 / 0.5));
		--sg-ink: light-dark(#17171c, #f2f1ec);
		--sg-ink-32: light-dark(rgb(23 23 28 / 0.54), rgb(242 241 236 / 0.32));
		--sg-ink-46: light-dark(rgb(23 23 28 / 0.65), rgb(242 241 236 / 0.46));
		--sg-ink-50: light-dark(rgb(23 23 28 / 0.68), rgb(242 241 236 / 0.5));
		--sg-ink-52: light-dark(rgb(23 23 28 / 0.69), rgb(242 241 236 / 0.52));
		--sg-ink-60: light-dark(rgb(23 23 28 / 0.75), rgb(242 241 236 / 0.6));
		--sg-ink-82: light-dark(rgb(23 23 28 / 0.92), rgb(242 241 236 / 0.82));
		--sg-line-10: light-dark(rgb(23 23 28 / 0.1), rgb(242 241 236 / 0.1));
		--sg-line-25: light-dark(rgb(23 23 28 / 0.25), rgb(242 241 236 / 0.25));
		--sg-ring: light-dark(#17171c, #f2f1ec);
		--sg-shadow-45: light-dark(rgb(22 24 36 / 0.14), rgb(0 0 0 / 0.45));
		--sg-sheen-06: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.06));
		--sg-surface-86: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.86));
	}

	[data-glass-host][data-glass-tone="night"] {
		color-scheme: dark;
	}

	[data-glass-host][data-glass-tone="day"] {
		color-scheme: light;
	}

	.fancy-smoked-search {
		color: var(--sg-ink);
	}

	/* The glass host: the field and, while mounted, the panel. It is absolutely
	   positioned so the panel overlays what follows instead of pushing it;
	   it is not portalled, so it lives in the root's stacking context. */
	.fancy-smoked-search-host {
		position: absolute;
		inset-inline: 0;
		top: 0;
		isolation: isolate;
		display: flex;
		flex-direction: column;
		gap: 8px;
		-webkit-tap-highlight-color: transparent;
	}

	.fancy-smoked-search-host[data-side="top"] {
		top: auto;
		bottom: 0;
		flex-direction: column-reverse;
	}

	.fancy-smoked-search-host[data-mounted] {
		z-index: 40;
	}

	.fancy-smoked-search-canvas {
		position: absolute;
		inset: -24px;
		width: calc(100% + 48px);
		height: calc(100% + 48px);
		z-index: -1;
		pointer-events: none;
	}

	.fancy-smoked-search-field {
		position: relative;
		display: flex;
		align-items: center;
		height: 2.75rem;
		flex: none;
		border-radius: 9999px;
	}

	.fancy-smoked-search-ink {
		position: absolute;
		inset-block: 0;
		inset-inline: 44px 18px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		color: transparent;
		pointer-events: none;
		user-select: none;
	}

	.fancy-smoked-search-icon {
		position: absolute;
		inset-inline-start: 17px;
		width: 16px;
		height: 16px;
		color: var(--sg-ink-60);
		pointer-events: none;
	}

	.fancy-smoked-search-input {
		position: relative;
		width: 100%;
		height: 100%;
		margin: 0;
		border: 0;
		border-radius: inherit;
		padding-block: 0;
		padding-inline: 44px 18px;
		background: transparent;
		color: inherit;
		font: inherit;
		caret-color: var(--sg-ink);
		outline: none;
	}

	.fancy-smoked-search-input::placeholder {
		color: var(--sg-ink-46);
		opacity: 1;
	}

	.fancy-smoked-search-input:focus-visible {
		outline: 1.5px solid var(--sg-ring);
		outline-offset: 3px;
		box-shadow: 0 0 0 5.5px var(--sg-halo-50);
	}

	.fancy-smoked-search-input:disabled {
		cursor: not-allowed;
	}

	[data-disabled] {
		opacity: 0.45;
	}

	.fancy-smoked-search-empty {
		position: absolute;
		inset-inline-end: 18px;
		font-size: 12px;
		color: var(--sg-ink-50);
		pointer-events: none;
	}

	.fancy-smoked-search-pulse {
		position: absolute;
		inset-inline-end: 18px;
		display: flex;
		gap: 4px;
		pointer-events: none;
	}

	.fancy-smoked-search-pulse i {
		width: 4px;
		height: 4px;
		border-radius: 9999px;
		background: var(--sg-ink);
		opacity: 0.5;
	}

	.fancy-smoked-search-list {
		position: relative;
		flex: none;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 6px;
		border-radius: 20px;
		outline: none;
		scrollbar-width: thin;
		scrollbar-color: var(--sg-line-25) transparent;
	}

	.fancy-smoked-search-list[data-state="closing"] {
		opacity: 0;
	}

	.fancy-smoked-search-option {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 2px;
		height: 40px;
		padding-inline: 12px;
		border-radius: 12px;
		color: var(--sg-ink-82);
		cursor: pointer;
		user-select: none;
	}

	.fancy-smoked-search-option[data-tall] {
		height: 56px;
	}

	.fancy-smoked-search-option[data-active] {
		color: var(--sg-ink);
	}

	.fancy-smoked-search-option[aria-disabled="true"] {
		color: var(--sg-ink-32);
		cursor: default;
	}

	.fancy-smoked-search-label,
	.fancy-smoked-search-description {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.fancy-smoked-search-label mark {
		background: none;
		color: var(--sg-ink);
		font-weight: 600;
	}

	.fancy-smoked-search-description {
		font-size: 12px;
		color: var(--sg-ink-52);
	}

	/* The selected item carries a small ivory mark. */
	.fancy-smoked-search-option[data-selected] .fancy-smoked-search-label::after {
		content: "";
		display: inline-block;
		width: 5px;
		height: 5px;
		margin-inline-start: 8px;
		vertical-align: middle;
		border-radius: 9999px;
		background: var(--sg-ink);
	}

	.fancy-smoked-search-status {
		position: absolute;
		width: 1px;
		height: 1px;
		margin: -1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	@media (prefers-reduced-motion: no-preference) {
		/* Rows arrive just behind the glass that pours under them. */
		.fancy-smoked-search-list[data-state="open"] {
			animation: fancy-smoked-search-rows var(--ft-duration-base, 300ms)
				var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1)) var(--ft-duration-micro, 80ms) both;
		}

		.fancy-smoked-search-list {
			transition: opacity var(--ft-duration-fast, 150ms)
				var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
		}

		.fancy-smoked-search-pulse i {
			animation: fancy-smoked-search-pulse 1.2s ease-in-out infinite;
		}

		.fancy-smoked-search-pulse i:nth-child(2) {
			animation-delay: var(--ft-duration-fast, 150ms);
		}

		.fancy-smoked-search-pulse i:nth-child(3) {
			animation-delay: var(--ft-duration-base, 300ms);
		}
	}

	@keyframes fancy-smoked-search-rows {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}

	[data-side="top"] > .fancy-smoked-search-list[data-state="open"] {
		animation-name: fancy-smoked-search-rows-up;
	}

	@keyframes fancy-smoked-search-rows-up {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}

	@keyframes fancy-smoked-search-pulse {
		50% {
			opacity: 1;
		}
	}

	/* CSS glass: on the server, before the first frame, and without WebGL2. */
	.fancy-smoked-search-host:not([data-glass="on"]) > .fancy-smoked-search-field,
	.fancy-smoked-search-host:not([data-glass="on"]) > .fancy-smoked-search-list {
		background: linear-gradient(180deg, var(--sg-sheen-06), transparent 45%), var(--sg-surface-86);
		box-shadow:
			inset 0 1px 0 var(--sg-edge-top-16),
			inset 0 0 0 1px var(--sg-edge-14),
			0 8px 22px -8px var(--sg-shadow-45);
		-webkit-backdrop-filter: blur(12px) saturate(140%);
		backdrop-filter: blur(12px) saturate(140%);
	}

	.fancy-smoked-search-host:not([data-glass="on"]) .fancy-smoked-search-option[data-active] {
		background: var(--sg-line-10);
		box-shadow: inset 0 0 0 1px var(--sg-edge-14);
	}

	.fancy-smoked-search-host:not([data-glass="on"]) > .fancy-smoked-search-canvas {
		visibility: hidden;
	}

	@media (forced-colors: active) {
		.fancy-smoked-search-canvas {
			display: none;
		}

		.fancy-smoked-search-field,
		.fancy-smoked-search-list,
		.fancy-smoked-search-host:not([data-glass="on"]) > .fancy-smoked-search-field,
		.fancy-smoked-search-host:not([data-glass="on"]) > .fancy-smoked-search-list {
			background: Field;
			color: FieldText;
			border: 1px solid FieldText;
			box-shadow: none;
			backdrop-filter: none;
		}

		.fancy-smoked-search-option,
		.fancy-smoked-search-description,
		.fancy-smoked-search-icon {
			color: FieldText;
		}

		.fancy-smoked-search-option[data-active],
		.fancy-smoked-search-host:not([data-glass="on"]) .fancy-smoked-search-option[data-active] {
			background: Highlight;
			color: HighlightText;
			box-shadow: none;
		}

		.fancy-smoked-search-option[aria-disabled="true"] {
			color: GrayText;
		}
	}
</style>
