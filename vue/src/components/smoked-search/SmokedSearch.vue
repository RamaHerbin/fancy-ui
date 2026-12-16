<script lang="ts">
import type { HTMLAttributes } from "vue";
import type { GlassBackdrop, GlassTone } from "../../internals/glass/glass-engine.js";
import type { SmokedSearchFilter, SmokedSearchItem } from "./smoked-search-core.js";

export type { SmokedSearchFilter, SmokedSearchItem };

export interface SmokedSearchProps {
	/** Everything that can be found. */
	items?: SmokedSearchItem[];
	/** The text in the field; two-way through `v-model:query`. */
	query?: string;
	/** The value of the last item picked; two-way through `v-model:value`. */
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
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import {
	computed,
	onBeforeUnmount,
	onMounted,
	ref,
	shallowRef,
	useAttrs,
	useTemplateRef,
	watch,
} from "vue";
import { cn } from "../../utils.js";
import { useField } from "../../internals/field.js";
import { mergeIds } from "../../internals/merge-ids.js";
import { useListbox } from "../../internals/listbox.js";
import { useFancyId } from "../../internals/use-id.js";
import { useReducedMotion } from "../../internals/motion/use-media-query.js";
import {
	attachGlass,
	type GlassShape,
	type GlassView,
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
	type SmokedSearchSide,
} from "./smoked-search-core.js";

defineOptions({ name: "SmokedSearch", inheritAttrs: false });

const {
	items = [],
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
} = defineProps<SmokedSearchProps>();

const query = defineModel<string>("query", { default: "" });
const value = defineModel<string | undefined>("value");

// Native attributes and listeners ride in `attrs` and land on the `<input>`.
const attrs = useAttrs();

const field = useField();
const uid = useFancyId();
const listId = `${uid}-list`;
const effectiveId = computed(() => field?.controlId ?? id ?? `${uid}-input`);
const effectiveDisabled = computed(() => field?.disabled ?? disabled);
const describedBy = computed(() =>
	mergeIds(field?.describedBy, attrs["aria-describedby"] as string | undefined)
);
const ariaLabel = computed(() =>
	field?.labelId ? undefined : (label ?? (attrs["aria-label"] as string | undefined))
);
// The list is named like the field: by `label`, the consumer's own name, a
// FormField label, or else the field's `<label>`, read when the list mounts.
const listNamed = computed(() => Boolean(label || attrs["aria-label"]));
const listLabelledBy = computed(() =>
	listNamed.value ? undefined : ((attrs["aria-labelledby"] as string | undefined) ?? field?.labelId)
);
const fieldLabelText = ref<string | undefined>(undefined);

const hostRef = useTemplateRef<HTMLDivElement>("host");
const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas");
const fieldRef = useTemplateRef<HTMLDivElement>("fieldEl");
const listRef = useTemplateRef<HTMLDivElement>("list");
const inputRef = useTemplateRef<HTMLInputElement>("input");
defineExpose({ ref: inputRef });

// Shallow refs: the engine objects hold DOM nodes and GL state, never made reactive.
const view = shallowRef<GlassView | null>(null);
let fieldShape: GlassShape | null = null;
let fieldShapeY = 0;
let panelShape: GlassShape | null = null;
let lensShape: GlassShape | null = null;
const layoutTick = ref(0);
const scrollTick = ref(0);

const reduced = useReducedMotion();

// The query the results are computed from: `query` itself, or `query` once
// typing has paused for `debounceMs`.
const applied = ref(query.value ?? "");
let debounceTimer: ReturnType<typeof setTimeout> | undefined;
// While an input method is composing, the text in the field is not final:
// it does not filter until the composition ends.
const composing = ref(false);
watch(
	[query, () => debounceMs, composing],
	([q, ms, isComposing], _old, onCleanup) => {
		if (isComposing) return;
		const text = q ?? "";
		clearTimeout(debounceTimer);
		if (!(ms > 0)) {
			applied.value = text;
			return;
		}
		debounceTimer = setTimeout(() => (applied.value = text), ms);
		onCleanup(() => clearTimeout(debounceTimer));
	},
	{ flush: "post" }
);

const focused = ref(false);
const dismissed = ref(false);
const browsing = ref(false);

const results = computed(() =>
	smokedSearchResults(items, applied.value, filter ?? smokedSearchDefaultFilter)
);
const open = computed(
	() =>
		focused.value &&
		!dismissed.value &&
		!effectiveDisabled.value &&
		results.value.length > 0 &&
		(applied.value.trim() !== "" || browsing.value)
);

// The panel stays mounted while the glass retracts, then leaves.
const mounted = ref(false);
const side = ref<SmokedSearchSide>("bottom");
let retractTimer: ReturnType<typeof setTimeout> | undefined;
const panelHeight = computed(() => smokedSearchPanelHeight(results.value));
// Rows stay on screen while the panel retracts, frozen as they were.
const shown = shallowRef<SmokedSearchItem[]>([]);
watch(
	[open, results],
	([isOpen, rows]) => {
		if (isOpen) shown.value = rows;
	},
	{ flush: "post" }
);

watch(
	open,
	(isOpen) => {
		if (isOpen) {
			clearTimeout(retractTimer);
			if (!mounted.value) {
				// Choose the side once per opening, from where the field is now.
				const r = fieldRef.value?.getBoundingClientRect();
				side.value = r
					? smokedSearchSide(
							{ top: r.top, bottom: r.bottom },
							window.innerHeight,
							panelHeight.value
						)
					: "bottom";
				mounted.value = true;
			}
		} else if (mounted.value) {
			clearTimeout(retractTimer);
			const ms = view.value && !reduced.value ? SMOKED_SEARCH_RETRACT_MS : 0;
			if (ms === 0) mounted.value = false;
			else retractTimer = setTimeout(() => (mounted.value = false), ms);
		}
	},
	{ flush: "post" }
);

const listbox = useListbox({
	count: () => results.value.length,
	enabled: (i) => !results.value[i]?.disabled,
	onActiveChange: (i) => scrollIntoView(i),
	loop: true,
});

onBeforeUnmount(() => {
	clearTimeout(retractTimer);
	clearTimeout(debounceTimer);
});

// A new set of results starts with nothing active: Enter right after typing
// never picks a row the user did not move to.
watch(results, () => listbox.setActive(-1), { flush: "post" });

const active = computed(() => (open.value ? listbox.activeIndex : -1));
const message = computed(() =>
	smokedSearchMessage({
		open: open.value,
		count: results.value.length,
		query: applied.value,
		loading,
		emptyText,
	})
);
const showEmpty = computed(
	() => focused.value && !loading && applied.value.trim() !== "" && results.value.length === 0
);
const rows = computed(() => (open.value ? results.value : shown.value));
const listLabel = computed(() =>
	listNamed.value
		? (label ?? (attrs["aria-label"] as string | undefined))
		: listLabelledBy.value
			? undefined
			: fieldLabelText.value
);
const listHeight = computed(() =>
	open.value ? panelHeight.value : smokedSearchPanelHeight(shown.value)
);

function optionId(i: number): string {
	return `${uid}-option-${i}`;
}

function rowAt(i: number): HTMLElement | null {
	const list = listRef.value;
	// `getElementById` rather than a selector: no `CSS.escape` needed.
	const el = list?.ownerDocument.getElementById(optionId(i));
	return el && list?.contains(el) ? el : null;
}

function scrollIntoView(i: number): void {
	const list = listRef.value;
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
watch(
	listRef,
	(list) => {
		if (!list) return;
		fieldLabelText.value = inputRef.value?.labels?.[0]?.textContent?.trim() || undefined;
		scrollIntoView(listbox.activeIndex);
	},
	{ flush: "post" }
);

// ---- glass ---------------------------------------------------------------

let teardown: (() => void) | null = null;

onMounted(() => {
	const h = hostRef.value;
	const canvas = canvasRef.value;
	if (!h || !canvas) return;
	const v = attachGlass({ tone, host: h, canvas, backdrop, reducedMotion: reduced.value });
	if (!v) return;
	const ro =
		typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => layoutTick.value++);
	ro?.observe(h);
	view.value = v;
	teardown = () => {
		ro?.disconnect();
		view.value = null;
		fieldShape = panelShape = lensShape = null;
		v.detach();
	};
});

onBeforeUnmount(() => {
	teardown?.();
	teardown = null;
});

watch(
	[view, () => tone, () => backdrop, reduced],
	([v, nextTone, nextBackdrop, isReduced]) => {
		v?.update({ tone: nextTone, backdrop: nextBackdrop, reducedMotion: isReduced });
	},
	{ flush: "post" }
);

const layout = computed(() => {
	void layoutTick.value;
	return smokedSearchLayout({
		width: hostRef.value?.offsetWidth ?? 0,
		fieldHeight: fieldRef.value?.offsetHeight ?? 44,
		panelHeight: listHeight.value,
		side: side.value,
		mounted: mounted.value,
		open: open.value,
	});
});

// Field and panel: two bodies joined by the smooth union.
watch(
	[view, layout, () => glow, mounted, listRef],
	([v, l, g, isMounted, el]) => {
		const fieldEl = fieldRef.value;
		if (!v || !fieldEl) return;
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
					side: side.value,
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
	},
	{ flush: "post" }
);

// The active row is a raised lens that slides between rows.
watch(
	[view, active, layout, () => glow, scrollTick],
	([v, i, l, g]) => {
		if (!v) return;
		const list = listRef.value;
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
	},
	{ flush: "post" }
);

let pointerInside = false;
function syncRim(): void {
	fieldShape?.hover(focused.value || pointerInside);
}
function handlePointerEnter(): void {
	pointerInside = true;
	setTimeout(syncRim);
}
function handlePointerLeave(): void {
	pointerInside = false;
	// After the engine's own leave handler, which drops the hover.
	setTimeout(syncRim);
}

/** The label split around the part the query matched, or null. */
function highlight(text: string): { before: string; hit: string; after: string } | null {
	const m = smokedSearchMatch(text, applied.value);
	return m
		? { before: text.slice(0, m.start), hit: text.slice(m.start, m.end), after: text.slice(m.end) }
		: null;
}
watch(focused, syncRim, { flush: "post" });

// ---- behaviour -----------------------------------------------------------

function select(item: SmokedSearchItem | undefined): void {
	if (!item || item.disabled) return;
	value.value = item.value;
	query.value = item.label;
	applied.value = item.label;
	clearTimeout(debounceTimer);
	dismissed.value = true;
	browsing.value = false;
	onSelect?.(item);
}

function handleInput(event: Event): void {
	if (effectiveDisabled.value) return;
	query.value = (event.currentTarget as HTMLInputElement).value;
	if (!composing.value) {
		dismissed.value = false;
		browsing.value = false;
	}
}

function handleCompositionEnd(event: CompositionEvent): void {
	composing.value = false;
	if (effectiveDisabled.value) return;
	query.value = (event.currentTarget as HTMLInputElement).value;
	dismissed.value = false;
	browsing.value = false;
}

function handleFocus(): void {
	focused.value = true;
	dismissed.value = false;
}

function handleBlur(): void {
	focused.value = false;
	browsing.value = false;
}

function openFrom(edge: "first" | "last"): void {
	dismissed.value = false;
	browsing.value = true;
	if (results.value.length > 0) listbox.moveToEdge(edge);
}

function handleKeydown(event: KeyboardEvent): void {
	if (!effectiveDisabled.value) handleOwnKey(event);
}

function handleOwnKey(event: KeyboardEvent): void {
	// Keys that drive an input method's candidates belong to it, Enter included.
	if (event.isComposing || event.keyCode === 229) return;
	switch (event.key) {
		case "ArrowDown":
			event.preventDefault();
			if (open.value) listbox.move(1);
			else openFrom("first");
			break;
		case "ArrowUp":
			event.preventDefault();
			if (open.value) listbox.move(-1);
			else openFrom("last");
			break;
		case "Home":
		case "End":
			// Inside the list they move the active row; otherwise the caret.
			if (open.value && listbox.activeIndex >= 0) {
				event.preventDefault();
				listbox.moveToEdge(event.key === "Home" ? "first" : "last");
			}
			break;
		case "Enter":
			if (open.value && listbox.activeIndex >= 0) {
				event.preventDefault();
				select(results.value[listbox.activeIndex]);
			}
			break;
		case "Escape":
			// First Escape closes the list, the next one empties the field.
			if (open.value) {
				event.preventDefault();
				event.stopPropagation();
				dismissed.value = true;
				browsing.value = false;
			} else if (query.value) {
				event.preventDefault();
				event.stopPropagation();
				query.value = "";
				applied.value = "";
			}
			break;
	}
}
</script>

<template>
	<div
		:class="cn('fancy-smoked-search relative block h-11 w-full text-sm', className)"
		:data-state="open ? 'open' : 'closed'"
	>
		<div
			ref="host"
			class="fancy-smoked-search-host"
			data-glass-host=""
			:data-glass-tone="tone === 'auto' ? undefined : tone"
			:data-side="side"
			:data-mounted="mounted ? '' : undefined"
			:data-disabled="effectiveDisabled ? '' : undefined"
		>
			<canvas
				ref="canvas"
				class="fancy-smoked-search-canvas"
				aria-hidden="true"
				data-glass-canvas=""
			></canvas>
			<div
				ref="fieldEl"
				class="fancy-smoked-search-field"
				@pointerenter="handlePointerEnter"
				@pointerleave="handlePointerLeave"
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
					ref="input"
					@input="handleInput"
					@focus="handleFocus"
					@blur="handleBlur"
					@keydown="handleKeydown"
					@compositionstart="composing = true"
					@compositionend="handleCompositionEnd"
					v-bind="attrs"
					type="text"
					role="combobox"
					:id="effectiveId"
					:name="name"
					:placeholder="placeholder"
					:value="query"
					:disabled="effectiveDisabled"
					autocomplete="off"
					:aria-label="ariaLabel"
					:aria-describedby="describedBy"
					:aria-expanded="open ? 'true' : 'false'"
					aria-haspopup="listbox"
					aria-autocomplete="list"
					:aria-controls="mounted ? listId : undefined"
					:aria-activedescendant="active >= 0 ? optionId(active) : undefined"
					:aria-busy="loading ? 'true' : undefined"
					class="fancy-smoked-search-input"
				/>
				<span v-if="loading" class="fancy-smoked-search-pulse" aria-hidden="true"
					><i></i><i></i><i></i
				></span>
				<span v-else-if="showEmpty" class="fancy-smoked-search-empty" aria-hidden="true">{{
					emptyText
				}}</span>
			</div>
			<div
				v-if="mounted"
				ref="list"
				:id="listId"
				role="listbox"
				:aria-label="listLabel"
				:aria-labelledby="listLabelledBy"
				:aria-busy="loading ? 'true' : undefined"
				tabindex="-1"
				class="fancy-smoked-search-list"
				:style="{ height: `${listHeight}px` }"
				:data-state="open ? 'open' : 'closing'"
				:inert="!open || undefined"
				@mousedown.prevent
				@scroll="scrollTick++"
			>
				<div
					v-for="(item, i) in rows"
					:id="optionId(i)"
					:key="item.value"
					role="option"
					tabindex="-1"
					:aria-selected="i === active ? 'true' : 'false'"
					:aria-disabled="item.disabled ? 'true' : undefined"
					class="fancy-smoked-search-option"
					:data-active="i === active ? '' : undefined"
					:data-selected="item.value === value ? '' : undefined"
					:data-tall="item.description ? '' : undefined"
					@pointermove="i !== listbox.activeIndex && listbox.setActive(i)"
					@click="select(item)"
				>
					<span class="fancy-smoked-search-label"
						><template v-if="highlight(item.label)"
							>{{ highlight(item.label)!.before }}<mark>{{ highlight(item.label)!.hit }}</mark
							>{{ highlight(item.label)!.after }}</template
						><template v-else>{{ item.label }}</template></span
					>
					<span v-if="item.description" class="fancy-smoked-search-description">{{
						item.description
					}}</span>
				</div>
			</div>
		</div>
		<div class="fancy-smoked-search-status" role="status" aria-live="polite">{{ message }}</div>
	</div>
</template>

<style scoped>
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
