import { forwardRef, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type {
	ChangeEvent,
	ComponentPropsWithoutRef,
	CompositionEvent,
	FocusEvent,
	KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { cn } from "../../utils.js";
import { useField } from "../../internals/field.js";
import { mergeIds } from "../../internals/merge-ids.js";
import { useListbox } from "../../internals/listbox.js";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { useComposedRefs } from "../../internals/dom/use-composed-refs.js";
import { useInertAttribute } from "../../internals/dom/use-inert-attribute.js";
import { useIsomorphicLayoutEffect } from "../../internals/dom/ssr.js";
import { useReducedMotion } from "../../internals/motion/media-query.js";
import {
	attachGlass,
	type GlassBackdrop,
	type GlassShape,
	type GlassView,
	type GlassTone,
} from "../../internals/glass/glass-engine.js";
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
	type SmokedSearchFilter,
	type SmokedSearchItem,
	type SmokedSearchSide,
} from "./smoked-search-core.js";
import "./smoked-search.css";

export type { SmokedSearchFilter, SmokedSearchItem };
export type SmokedSearchBackdrop = GlassBackdrop;

export interface SmokedSearchOwnProps {
	/** Everything that can be found. */
	items?: SmokedSearchItem[];
	/** The text in the field. Pass it (with `onQueryChange`) to control the field. */
	query?: string;
	/** Initial text of an uncontrolled field. */
	defaultQuery?: string;
	/** Called with the text on every change, including a pick and the second Escape. */
	onQueryChange?: (query: string) => void;
	/** The value of the last item picked. Pass it (with `onValueChange`) to control it. */
	value?: string;
	/** Initial picked value of an uncontrolled search. */
	defaultValue?: string;
	/** Called with the value of the item picked. */
	onValueChange?: (value: string | undefined) => void;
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
	 * What the glass shows through: `"none"` (flat smoke), `"page"` (the live page behind
	 * it), an `<img>` or `<canvas>` on the page, a detached image/canvas/bitmap, or a provider.
	 */
	backdrop?: SmokedSearchBackdrop;
	/**
	 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
	 * `"auto"`: picked from what is behind the glass, again when the theme changes.
	 */
	tone?: GlassTone;
	/** Accessible name, for a field with no visible label next to it. */
	label?: string;
	/** Native `name` of the text field, read on form submission (the query is submitted). */
	name?: string;
	/** Element id of the text field. Overridden by a surrounding FormField's own `controlId`. */
	id?: string;
	/** Blocks focus and typing. Overridden by a surrounding FormField. */
	disabled?: boolean;
	/** Additional CSS classes on the root (set the width here). */
	className?: string;
}

/** Own props plus native `<input>` attributes; the rest go to the `<input>`. */
export interface SmokedSearchProps
	extends
		Omit<
			ComponentPropsWithoutRef<"input">,
			keyof SmokedSearchOwnProps | "type" | "role" | "autoComplete"
		>,
		SmokedSearchOwnProps {}

/** Pad between the lens and the visible edge when scrolling a row into view, CSS px. */
const SCROLL_PAD = 6;

/**
 * SmokedSearch - a search field on dark glass that grows into its results.
 *
 * The field and the result panel are two bodies of one WebGL2 glass view,
 * joined by a smooth union; the active row is a raised lens that slides between
 * rows. The `ref` points at the native `<input>`. Without WebGL2, on the server
 * and before the first frame, a CSS glass shows instead.
 */
export const SmokedSearch = forwardRef<HTMLInputElement, SmokedSearchProps>(
	function SmokedSearch(props, forwardedRef) {
		const {
			items = [],
			query: queryProp,
			defaultQuery = "",
			onQueryChange,
			value: valueProp,
			defaultValue,
			onValueChange,
			onSelect,
			filter = smokedSearchDefaultFilter,
			placeholder = "Search",
			emptyText = "No results",
			loading = false,
			debounceMs = 0,
			glow = "violet",
			backdrop = "none",
			tone = "auto",
			label,
			name,
			id,
			disabled = false,
			className = "",
			onChange,
			onFocus,
			onBlur,
			onKeyDown,
			"aria-describedby": consumerDescribedBy,
			"aria-label": consumerAriaLabel,
			"aria-labelledby": consumerLabelledBy,
			onCompositionStart,
			onCompositionEnd,
			...rest
		} = props;
		// `query` and `value` are `$bindable` in Svelte: controlled/uncontrolled pairs here.
		const queryControlled = queryProp !== undefined;
		const [queryState, setQueryState] = useState(defaultQuery);
		const query = queryControlled ? queryProp : queryState;
		// Passing `value` at all controls it, so a parent can reset it to `undefined`
		// ("nothing picked") without the last pick coming back from internal state.
		const valueControlled = "value" in props;
		const [valueState, setValueState] = useState<string | undefined>(defaultValue);
		const value = valueControlled ? valueProp : valueState;

		const field = useField();
		const uid = useId();
		const listId = `${uid}-list`;
		const effectiveId = field?.controlId ?? id ?? `${uid}-input`;
		const effectiveDisabled = field?.disabled ?? disabled;
		const describedBy = mergeIds(field?.describedBy, consumerDescribedBy);

		const hostRef = useRef<HTMLDivElement>(null);
		const canvasRef = useRef<HTMLCanvasElement>(null);
		const fieldElRef = useRef<HTMLDivElement>(null);
		const listRef = useRef<HTMLDivElement | null>(null);
		const inputRef = useRef<HTMLInputElement | null>(null);
		const setInputRef = useComposedRefs<HTMLInputElement>(forwardedRef, inputRef);

		const [view, setView] = useState<GlassView | null>(null);
		const fieldShapeRef = useRef<GlassShape | null>(null);
		const fieldShapeYRef = useRef(0);
		const panelShapeRef = useRef<GlassShape | null>(null);
		const lensShapeRef = useRef<GlassShape | null>(null);
		const [layoutTick, setLayoutTick] = useState(0);
		const [scrollTick, setScrollTick] = useState(0);
		const pointerInsideRef = useRef(false);

		// The query the results are computed from: `query` itself, or `query` once
		// typing has paused for `debounceMs`.
		const [debounced, setDebounced] = useState(query);
		const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
		useEffect(() => {
			if (!(debounceMs > 0)) return;
			clearTimeout(debounceTimerRef.current);
			debounceTimerRef.current = setTimeout(() => setDebounced(query), debounceMs);
			return () => clearTimeout(debounceTimerRef.current);
		}, [query, debounceMs]);
		// While an input method is composing, the text in the field is not final: the
		// results stay on the text from before the composition until it ends.
		const [composingFrom, setComposingFrom] = useState<string | null>(null);
		const applied = composingFrom ?? (debounceMs > 0 ? debounced : query);

		const [focused, setFocused] = useState(false);
		const [dismissed, setDismissed] = useState(false);
		const [browsing, setBrowsing] = useState(false);

		const results = useMemo(
			() => smokedSearchResults(items, applied, filter ?? smokedSearchDefaultFilter),
			[items, applied, filter]
		);
		const open =
			focused &&
			!dismissed &&
			!effectiveDisabled &&
			results.length > 0 &&
			(applied.trim() !== "" || browsing);

		// The panel stays mounted while the glass retracts, then leaves.
		const [mounted, setMounted] = useState(false);
		const [side, setSide] = useState<SmokedSearchSide>("bottom");
		const retractTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
		const panelHeight = smokedSearchPanelHeight(results);
		// Rows stay on screen while the panel retracts, frozen as they were.
		const shownRef = useRef<SmokedSearchItem[]>([]);
		if (open) shownRef.current = results;
		const shown = shownRef.current;
		const rows = open ? results : shown;
		const effectivePanelHeight = open ? panelHeight : smokedSearchPanelHeight(shown);

		const reducedMotion = useReducedMotion();
		const live = useLiveRef({
			tone,
			backdrop,
			reducedMotion,
			mounted,
			panelHeight,
			side,
			view,
			focused,
			results,
		});

		useEffect(() => {
			if (open) {
				clearTimeout(retractTimerRef.current);
				if (!live.current.mounted) {
					// Choose the side once per opening, from where the field is now.
					const r = fieldElRef.current?.getBoundingClientRect();
					setSide(
						r
							? smokedSearchSide(
									{ top: r.top, bottom: r.bottom },
									window.innerHeight,
									live.current.panelHeight
								)
							: "bottom"
					);
					setMounted(true);
				}
			} else if (live.current.mounted) {
				clearTimeout(retractTimerRef.current);
				const ms = live.current.view && !live.current.reducedMotion ? SMOKED_SEARCH_RETRACT_MS : 0;
				if (ms === 0) setMounted(false);
				else retractTimerRef.current = setTimeout(() => setMounted(false), ms);
			}
		}, [open, live]);

		useEffect(
			() => () => {
				clearTimeout(retractTimerRef.current);
				clearTimeout(debounceTimerRef.current);
			},
			[]
		);

		function optionId(i: number): string {
			return `${uid}-option-${i}`;
		}

		function rowAt(i: number): HTMLElement | null {
			const list = listRef.current;
			const el = list?.ownerDocument.getElementById(optionId(i));
			return el && list?.contains(el) ? el : null;
		}

		function scrollIntoView(i: number): void {
			const list = listRef.current;
			const row = i >= 0 ? rowAt(i) : null;
			if (!list || !row) return;
			const top = row.offsetTop;
			const bottom = top + row.offsetHeight;
			if (top - SCROLL_PAD < list.scrollTop) list.scrollTop = top - SCROLL_PAD;
			else if (bottom + SCROLL_PAD > list.scrollTop + list.clientHeight)
				list.scrollTop = bottom + SCROLL_PAD - list.clientHeight;
		}

		const listbox = useListbox({
			count: results.length,
			enabled: (i) => !results[i]?.disabled,
			onActiveChange: scrollIntoView,
			loop: true,
		});

		// A new set of results starts with nothing active: Enter right after typing
		// never picks a row the user did not move to. Keyed on the values, so a parent
		// that passes a fresh `items` array each render does not reset the active row.
		const resultsKey = results.map((r) => r.value).join("\u0000");
		const setActive = listbox.setActive;
		useEffect(() => {
			setActive(-1);
		}, [resultsKey, setActive]);

		const active = open ? listbox.activeIndex : -1;

		// An arrow key that opens the list makes a row active before the list is
		// mounted: bring that row into view once it is.
		const activeIndexRef = useLiveRef(listbox.activeIndex);
		useIsomorphicLayoutEffect(() => {
			if (mounted) scrollIntoView(activeIndexRef.current);
			// `scrollIntoView` reads the DOM; only the mount matters here.
			// eslint-disable-next-line react-hooks/exhaustive-deps
		}, [mounted]);
		const message = smokedSearchMessage({
			open,
			count: results.length,
			query: applied,
			loading,
			emptyText,
		});
		const showEmpty = focused && !loading && applied.trim() !== "" && results.length === 0;

		// The list is named like the field: by `label`, the consumer's own name, a
		// FormField label, or else the field's `<label>`, read when the list mounts.
		const named = Boolean(label || consumerAriaLabel);
		const listLabelledBy = named ? undefined : (consumerLabelledBy ?? field?.labelId);
		const [fieldLabelText, setFieldLabelText] = useState<string | undefined>(undefined);
		useEffect(() => {
			if (mounted)
				setFieldLabelText(inputRef.current?.labels?.[0]?.textContent?.trim() || undefined);
		}, [mounted]);
		const listLabel = named
			? (label ?? consumerAriaLabel)
			: listLabelledBy
				? undefined
				: fieldLabelText;

		// ---- glass ---------------------------------------------------------------

		// One view per mount. The engine keeps its context across detach, so Strict
		// Mode's attach, detach, attach ends with exactly one live view.
		useEffect(() => {
			const host = hostRef.current;
			const canvas = canvasRef.current;
			if (!host || !canvas) return;
			const init = live.current;
			const v = attachGlass({
				host,
				canvas,
				backdrop: init.backdrop,
				tone: init.tone,
				reducedMotion: init.reducedMotion,
			});
			if (!v) return;
			const ro =
				typeof ResizeObserver === "undefined"
					? null
					: new ResizeObserver(() => setLayoutTick((t) => t + 1));
			ro?.observe(host);
			setView(v);
			return () => {
				ro?.disconnect();
				setView(null);
				fieldShapeRef.current = panelShapeRef.current = lensShapeRef.current = null;
				v.detach();
			};
		}, [live]);

		useEffect(() => {
			view?.update({ tone, backdrop, reducedMotion });
		}, [view, tone, backdrop, reducedMotion]);

		/** Glass boxes from what is measured now: the host width, the field height, the panel height. */
		const measureLayout = useCallback(
			() =>
				smokedSearchLayout({
					width: hostRef.current?.offsetWidth ?? 0,
					fieldHeight: fieldElRef.current?.offsetHeight ?? 44,
					panelHeight: effectivePanelHeight,
					side,
					mounted,
					open,
				}),
			[effectivePanelHeight, side, mounted, open]
		);

		const syncRim = useCallback((): void => {
			fieldShapeRef.current?.hover(live.current.focused || pointerInsideRef.current);
		}, [live]);

		// Field and panel: two bodies joined by the smooth union.
		useEffect(() => {
			const v = view;
			if (!v) return;
			void layoutTick;
			const l = measureLayout();
			const el = listRef.current;
			const fieldEl = fieldElRef.current;
			if (!fieldEl) return;
			const fieldSpec = {
				kind: "body" as const,
				rect: l.field,
				radius: l.field.height / 2,
				glow,
				swell: true,
				press: false,
			};
			// The field never moves on screen, but it moves inside the host when
			// the panel opens above it: re-add it there rather than animate it.
			if (fieldShapeRef.current && fieldShapeYRef.current !== l.field.y) {
				fieldShapeRef.current.remove();
				fieldShapeRef.current = null;
			}
			if (fieldShapeRef.current) fieldShapeRef.current.update(fieldSpec);
			else fieldShapeRef.current = v.addShape(fieldEl, fieldSpec);
			fieldShapeYRef.current = l.field.y;
			syncRim();

			if (mounted && el) {
				const spec = {
					kind: "body" as const,
					rect: l.panel,
					radius: 20,
					glow,
					swell: false,
					press: true,
					layoutFrequency: SMOKED_SEARCH_POUR_FREQUENCY,
					layoutDamping: SMOKED_SEARCH_POUR_DAMPING,
				};
				if (panelShapeRef.current) panelShapeRef.current.update(spec);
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
					panelShapeRef.current = v.addShape(el, {
						...spec,
						rect: { ...closed, y: closed.y + l.field.y },
					});
					panelShapeRef.current.update(spec);
				}
			} else if (panelShapeRef.current) {
				panelShapeRef.current.remove();
				panelShapeRef.current = null;
			}
		}, [view, layoutTick, measureLayout, glow, mounted, side, syncRim]);

		// The active row is a raised lens that slides between rows.
		useEffect(() => {
			const v = view;
			if (!v) return;
			void layoutTick;
			void scrollTick;
			const l = measureLayout();
			const list = listRef.current;
			const row = active >= 0 && list ? rowAt(active) : null;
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
				lensShapeRef.current?.remove();
				lensShapeRef.current = null;
				return;
			}
			const spec = {
				kind: "lens" as const,
				rect,
				radius: 12,
				glow,
				swell: false,
				press: false,
				layoutFrequency: SMOKED_SEARCH_LENS_FREQUENCY,
				layoutDamping: SMOKED_SEARCH_LENS_DAMPING,
			};
			if (lensShapeRef.current) lensShapeRef.current.update(spec);
			else lensShapeRef.current = v.addShape(null, spec);
			// `rowAt` reads the DOM by id; it is not a dependency.
			// eslint-disable-next-line react-hooks/exhaustive-deps
		}, [view, active, layoutTick, scrollTick, measureLayout, glow, mounted]);

		useEffect(() => {
			syncRim();
		}, [focused, view, syncRim]);

		// ---- behaviour -----------------------------------------------------------

		function setQuery(next: string): void {
			if (!queryControlled) setQueryState(next);
			onQueryChange?.(next);
		}

		function select(item: SmokedSearchItem | undefined): void {
			if (!item || item.disabled) return;
			if (!valueControlled) setValueState(item.value);
			onValueChange?.(item.value);
			setQuery(item.label);
			clearTimeout(debounceTimerRef.current);
			setDebounced(item.label);
			setDismissed(true);
			setBrowsing(false);
			onSelect?.(item);
		}

		function handleInput(event: ChangeEvent<HTMLInputElement>): void {
			if (effectiveDisabled) return;
			setQuery(event.currentTarget.value);
			if (composingFrom === null) {
				setDismissed(false);
				setBrowsing(false);
			}
			onChange?.(event);
		}

		function handleCompositionStart(event: CompositionEvent<HTMLInputElement>): void {
			setComposingFrom(applied);
			onCompositionStart?.(event);
		}

		function handleCompositionEnd(event: CompositionEvent<HTMLInputElement>): void {
			setComposingFrom(null);
			if (!effectiveDisabled) {
				const text = event.currentTarget.value;
				setQuery(text);
				setDismissed(false);
				setBrowsing(false);
			}
			onCompositionEnd?.(event);
		}

		function handleFocus(event: FocusEvent<HTMLInputElement>): void {
			setFocused(true);
			setDismissed(false);
			onFocus?.(event);
		}

		function handleBlur(event: FocusEvent<HTMLInputElement>): void {
			setFocused(false);
			setBrowsing(false);
			onBlur?.(event);
		}

		function openFrom(edge: "first" | "last"): void {
			setDismissed(false);
			setBrowsing(true);
			if (results.length > 0) listbox.moveToEdge(edge);
		}

		function handleKeyDown(event: ReactKeyboardEvent<HTMLInputElement>): void {
			if (!effectiveDisabled) handleOwnKey(event);
			onKeyDown?.(event);
		}

		function handleOwnKey(event: ReactKeyboardEvent<HTMLInputElement>): void {
			// Keys that drive an input method's candidates belong to it, Enter included.
			if (event.nativeEvent.isComposing || event.keyCode === 229) return;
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
						setDismissed(true);
						setBrowsing(false);
					} else if (query) {
						event.preventDefault();
						event.stopPropagation();
						setQuery("");
						setDebounced("");
					}
					break;
			}
		}

		// `inert` is written straight to the node (see the hook): React 18 has no spelling for it.
		const setInertRef = useInertAttribute<HTMLDivElement>(!open);
		const setListRef = useCallback(
			(node: HTMLDivElement | null) => {
				listRef.current = node;
				setInertRef(node);
			},
			[setInertRef]
		);

		return (
			<div
				className={cn("fancy-smoked-search relative block h-11 w-full text-sm", className)}
				data-state={open ? "open" : "closed"}
			>
				<div
					ref={hostRef}
					className="fancy-smoked-search-host"
					data-glass-host=""
					data-glass-tone={tone === "auto" ? undefined : tone}
					data-side={side}
					data-mounted={mounted ? "" : undefined}
					data-disabled={effectiveDisabled ? "" : undefined}
				>
					<canvas
						ref={canvasRef}
						className="fancy-smoked-search-canvas"
						aria-hidden="true"
						data-glass-canvas=""
					/>
					<div
						ref={fieldElRef}
						className="fancy-smoked-search-field"
						onPointerEnter={() => {
							pointerInsideRef.current = true;
							setTimeout(syncRim);
						}}
						onPointerLeave={() => {
							pointerInsideRef.current = false;
							// After the engine's own leave handler, which drops the hover.
							setTimeout(syncRim);
						}}
					>
						{/* Invisible marks at both ends of the text: the engine keeps its
					    contrast floor under text, and an input has no text node. */}
						<span className="fancy-smoked-search-ink" aria-hidden="true">
							<span>.</span>
							<span>.</span>
						</span>
						<svg
							className="fancy-smoked-search-icon"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth="2"
							strokeLinecap="round"
							aria-hidden="true"
						>
							<circle cx="11" cy="11" r="7" />
							<line x1="20.5" y1="20.5" x2="16" y2="16" />
						</svg>
						<input
							{...rest}
							ref={setInputRef}
							type="text"
							role="combobox"
							id={effectiveId}
							name={name}
							placeholder={placeholder}
							value={query}
							disabled={effectiveDisabled}
							autoComplete="off"
							aria-label={field?.labelId ? undefined : (label ?? consumerAriaLabel)}
							aria-labelledby={consumerLabelledBy}
							aria-describedby={describedBy}
							aria-expanded={open}
							aria-haspopup="listbox"
							aria-autocomplete="list"
							aria-controls={mounted ? listId : undefined}
							aria-activedescendant={active >= 0 ? optionId(active) : undefined}
							aria-busy={loading ? "true" : undefined}
							className="fancy-smoked-search-input"
							onChange={handleInput}
							onFocus={handleFocus}
							onBlur={handleBlur}
							onKeyDown={handleKeyDown}
							onCompositionStart={handleCompositionStart}
							onCompositionEnd={handleCompositionEnd}
						/>
						{loading ? (
							<span className="fancy-smoked-search-pulse" aria-hidden="true">
								<i />
								<i />
								<i />
							</span>
						) : showEmpty ? (
							<span className="fancy-smoked-search-empty" aria-hidden="true">
								{emptyText}
							</span>
						) : null}
					</div>
					{mounted ? (
						<div
							ref={setListRef}
							id={listId}
							role="listbox"
							aria-label={listLabel}
							aria-labelledby={listLabelledBy}
							aria-busy={loading ? "true" : undefined}
							tabIndex={-1}
							className="fancy-smoked-search-list"
							style={{ height: `${effectivePanelHeight}px` }}
							data-state={open ? "open" : "closing"}
							onMouseDown={(e) => e.preventDefault()}
							onScroll={() => setScrollTick((t) => t + 1)}
						>
							{rows.map((item, i) => {
								const match = smokedSearchMatch(item.label, applied);
								return (
									// The input drives the rows from the keyboard.
									// eslint-disable-next-line jsx-a11y/click-events-have-key-events
									<div
										key={item.value}
										id={optionId(i)}
										role="option"
										tabIndex={-1}
										aria-selected={i === active}
										aria-disabled={item.disabled ? "true" : undefined}
										className="fancy-smoked-search-option"
										data-active={i === active ? "" : undefined}
										data-selected={item.value === value ? "" : undefined}
										data-tall={item.description ? "" : undefined}
										onPointerMove={() => {
											if (i !== listbox.activeIndex) listbox.setActive(i);
										}}
										onClick={() => select(item)}
									>
										<span className="fancy-smoked-search-label">
											{match ? (
												<>
													{item.label.slice(0, match.start)}
													<mark>{item.label.slice(match.start, match.end)}</mark>
													{item.label.slice(match.end)}
												</>
											) : (
												item.label
											)}
										</span>
										{item.description ? (
											<span className="fancy-smoked-search-description">{item.description}</span>
										) : null}
									</div>
								);
							})}
						</div>
					) : null}
				</div>
				<div className="fancy-smoked-search-status" role="status" aria-live="polite">
					{message}
				</div>
			</div>
		);
	}
);

SmokedSearch.displayName = "SmokedSearch";
