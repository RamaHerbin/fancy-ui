<script lang="ts" module>
	import type { GlassTone } from "../_internals/glass/glass-engine.js";
	import type { HTMLButtonAttributes } from "svelte/elements";
	import type { GlassBackdrop } from "../_internals/glass/glass-engine.js";
	import type {
		SmokedSelectAlign,
		SmokedSelectOption,
		SmokedSelectSide,
	} from "./smoked-select-core.js";

	export type { SmokedSelectAlign, SmokedSelectOption, SmokedSelectSide };

	export interface SmokedSelectOwnProps {
		/** The options to choose from, in order. */
		options: SmokedSelectOption[];
		/** The selected value; bindable. `""` means nothing is selected. */
		value?: string;
		/** Called with the new value whenever the selection changes. */
		onValueChange?: (value: string) => void;
		/** Shown in the button while nothing is selected. */
		placeholder?: string;
		/** Side of the button the list opens on; it flips when there is no room. */
		side?: SmokedSelectSide;
		/** Alignment of a list wider than the button, along the writing direction. */
		align?: SmokedSelectAlign;
		/** Blocks opening and leaves the value out of form submission. Overridden by a surrounding FormField. */
		disabled?: boolean;
		/** Native `name`: a hidden native select carries the value in form submission. */
		name?: string;
		/** A value must be picked before the form submits. Overridden by a surrounding FormField. */
		required?: boolean;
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
		/** Accessible name of the button and the list, for a control with no visible label. */
		label?: string;
		/** Element id of the button. Overridden by a surrounding FormField's own `controlId`. */
		id?: string;
		/** Additional CSS classes on the root, which reserves the button's place (set the width here). */
		class?: string;
		/** The button (`role="combobox"`). */
		ref?: HTMLButtonElement | null;
	}

	/** Own props plus native `<button>` attributes; the rest go to the button. */
	export type SmokedSelectProps = SmokedSelectOwnProps &
		Omit<HTMLButtonAttributes, keyof SmokedSelectOwnProps | "type" | "role" | "children" | "value">;
</script>

<script lang="ts">
	import { onDestroy, tick, untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import { getField } from "../_internals/field.svelte.js";
	import { mergeIds } from "../_internals/merge-ids.js";
	import { createListbox } from "../_internals/listbox.svelte.js";
	import { dismissable } from "../_internals/dismissable.js";
	import { createReducedMotion } from "../_internals/motion/media-query.svelte.js";
	import {
		attachGlass,
		type GlassShape,
		type GlassView,
	} from "../_internals/glass/glass-engine.js";
	import { SPRING_MAX_DT } from "../_internals/glass/glass-spring.js";
	import {
		SMOKED_SELECT_LENS_DAMPING,
		SMOKED_SELECT_LENS_FREQUENCY,
		SMOKED_SELECT_REST_UNION,
		smokedSelectLensRect,
		smokedSelectListHeight,
		smokedSelectPour,
		smokedSelectRetract,
		smokedSelectRide,
		smokedSelectClip,
		smokedSelectSide,
		type SmokedSelectBox,
		type SmokedSelectFrame,
		type SmokedSelectGeometry,
	} from "./smoked-select-core.js";

	let {
		options,
		value = $bindable(""),
		onValueChange,
		placeholder = "Select",
		side = "bottom",
		align = "start",
		disabled = false,
		name,
		required = false,
		glow = "violet",
		tone = "auto",
		backdrop = "none",
		label,
		id,
		class: className = "",
		ref = $bindable(null),
		onclick,
		onkeydown,
		"aria-describedby": consumerDescribedBy,
		"aria-label": consumerAriaLabel,
		...rest
	}: SmokedSelectProps = $props();

	/** Corner radius of the list's glass and of its clip, CSS px. */
	const LIST_RADIUS = 18;
	/**
	 * Layout spring of the list shape: stiff enough to follow the timeline within
	 * a frame, so the glass and the clipped rows never drift apart.
	 */
	const FOLLOW_FREQUENCY = 240;

	const field = getField();
	const uid = $props.id();
	const listId = `${uid}-list`;
	const effectiveId = $derived(field?.controlId ?? id);
	const effectiveDisabled = $derived(field?.disabled ?? disabled);
	const effectiveRequired = $derived(field?.required ?? required);
	const effectiveInvalid = $derived(field?.invalid ?? false);
	const describedBy = $derived(mergeIds(field?.describedBy, consumerDescribedBy));
	const ariaLabel = $derived(label ?? consumerAriaLabel);
	// The button's id: the consumer's, or an internal one the list can point at.
	const triggerId = $derived(effectiveId ?? `${uid}-trigger`);
	// Without its own label the list borrows the button's name, which a plain
	// `<label for>` gives it.
	const listLabelledBy = $derived(ariaLabel ? undefined : (field?.labelId ?? triggerId));

	let host: HTMLDivElement;
	let canvas: HTMLCanvasElement;
	let native: HTMLSelectElement | undefined = $state();
	let list: HTMLDivElement | undefined = $state();
	let view: GlassView | null = $state.raw(null);
	let triggerShape: GlassShape | null = null;
	let triggerY = NaN;
	let listShape: GlassShape | null = null;
	let lensShape: GlassShape | null = null;

	let open = $state(false);
	// The list stays mounted while its glass retracts into the button.
	let mounted = $state(false);
	// The pour has finished: the active option may show its lens.
	let settled = $state(false);
	let placedSide = $state(untrack(() => side));
	let layoutTick = $state(0);
	let scrollTick = $state(0);

	let geometry: SmokedSelectGeometry | null = null;
	/** Writing direction of the list, read once per opening. */
	let rtl = false;
	let frame: SmokedSelectFrame | null = null;
	let raf = 0;

	const reduced = createReducedMotion();
	$effect(() => reduced.start());

	const selectedIndex = $derived(options.findIndex((o) => o.value === value));
	const selectedOption = $derived(selectedIndex === -1 ? undefined : options[selectedIndex]);
	const listHeight = $derived(smokedSelectListHeight(options.length));

	function isEnabled(index: number): boolean {
		const o = options[index];
		return !!o && !o.disabled;
	}

	function optionId(index: number): string {
		return `${uid}-option-${index}`;
	}

	// ---- value ---------------------------------------------------------------

	/** The one place `value` changes. Returns true when it did. */
	function setValue(next: string): boolean {
		if (value === next) return false;
		value = next;
		onValueChange?.(next);
		return true;
	}

	function commitIndex(index: number): boolean {
		if (!isEnabled(index)) return false;
		return setValue(options[index]!.value);
	}

	// While closed, the only way the active option moves is typeahead, which
	// commits at once (as a native select does). While open it only highlights.
	function handleActiveChange(index: number): void {
		if (!open) commitIndex(index);
		else scrollIntoView(index);
	}

	const listbox = createListbox({
		count: () => options.length,
		enabled: isEnabled,
		onActiveChange: handleActiveChange,
	});

	/**
	 * While closed, the active option is the selected one: typeahead then
	 * starts from the value, not from a row left highlighted when the list
	 * last closed. Moving it here commits nothing, since it already is the value.
	 */
	function syncActiveToValue(): void {
		listbox.setActive(selectedIndex !== -1 && isEnabled(selectedIndex) ? selectedIndex : -1);
	}

	// Options that shrink under an open list must not leave the active index
	// pointing past the end.
	$effect(() => {
		if (listbox.activeIndex !== -1 && listbox.activeIndex >= options.length) {
			untrack(() => listbox.setActive(-1));
		}
	});

	/** The state a form reset returns to: the value the select was created with. */
	const initialValue = untrack(() => value ?? "");
	$effect(() => {
		const form = native?.form;
		if (!form) return;
		let timer = 0;
		const onReset = () => {
			clearTimeout(timer);
			timer = window.setTimeout(() => {
				// The browser reset the native select to its empty first option; when
				// the value does not change, nothing re-renders to write it back.
				if (!setValue(initialValue) && native) native.value = initialValue;
			}, 0);
		};
		form.addEventListener("reset", onReset);
		return () => {
			clearTimeout(timer);
			form.removeEventListener("reset", onReset);
		};
	});

	// ---- open and close ------------------------------------------------------

	function openList(edge: "first" | "last"): void {
		if (effectiveDisabled || open) return;
		if (!mounted) {
			const r = ref?.getBoundingClientRect();
			placedSide = r
				? smokedSelectSide(
						{ top: r.top, bottom: r.bottom },
						window.innerHeight,
						listHeight,
						side,
						undefined,
						undefined,
						smokedSelectClip(host)
					)
				: side;
		}
		open = true;
		mounted = true;
		if (selectedIndex !== -1 && isEnabled(selectedIndex)) listbox.setActive(selectedIndex);
		else listbox.moveToEdge(edge);
	}

	function closeList(): void {
		if (!open) return;
		open = false;
		settled = false;
		retract();
	}

	function commitActiveAndClose(): void {
		if (listbox.activeIndex !== -1) commitIndex(listbox.activeIndex);
		closeList();
	}

	// Once the list is in the document (or open again while it retracts), pour it.
	$effect(() => {
		if (list && open) untrack(pour);
	});

	onDestroy(() => {
		listbox.destroy();
		// onDestroy also runs on the server, where no frame was ever requested.
		if (raf) cancelAnimationFrame(raf);
	});

	// ---- glass ---------------------------------------------------------------

	function boxOf(el: HTMLElement): SmokedSelectBox {
		return { x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight };
	}

	function measure(): SmokedSelectGeometry | null {
		if (!ref || !list) return null;
		return { trigger: boxOf(ref), list: boxOf(list), side: placedSide };
	}

	/** The button's shape, re-added rather than animated when it moves inside the host. */
	function syncTrigger(): void {
		const v = view;
		if (!v || !ref) return;
		const rect = boxOf(ref);
		const spec = {
			kind: "body" as const,
			rect,
			radius: rect.height / 2,
			glow,
			swell: !effectiveDisabled,
			press: !effectiveDisabled,
		};
		if (triggerShape && triggerY !== rect.y) {
			triggerShape.remove();
			triggerShape = null;
		}
		if (triggerShape) triggerShape.update(spec);
		else triggerShape = v.addShape(ref, spec);
		triggerY = rect.y;
	}

	function setListRect(rect: SmokedSelectBox): void {
		const v = view;
		if (!v || !list) return;
		const spec = {
			kind: "body" as const,
			rect,
			radius: LIST_RADIUS,
			glow,
			swell: false,
			press: true,
			layoutFrequency: FOLLOW_FREQUENCY,
			layoutDamping: 1,
		};
		if (listShape) listShape.update(spec);
		else listShape = v.addShape(list, spec);
	}

	/** Rows ride on the glass and are clipped to it while it moves; null puts them at rest. */
	function ride(rect: SmokedSelectBox | null, reveal = 1): void {
		if (!list) return;
		if (!rect || !geometry) {
			list.style.removeProperty("transform");
			list.style.removeProperty("clip-path");
			list.style.removeProperty("--fancy-smoked-select-reveal");
			return;
		}
		list.style.setProperty("--fancy-smoked-select-reveal", reveal.toFixed(3));
		const r = smokedSelectRide(rect, geometry.list, geometry.side, rtl);
		list.style.transform = `translate(${r.x.toFixed(2)}px, ${r.y.toFixed(2)}px)`;
		list.style.clipPath = `inset(${r.top.toFixed(2)}px ${r.right.toFixed(2)}px ${r.bottom.toFixed(2)}px ${r.left.toFixed(2)}px round ${LIST_RADIUS}px)`;
	}

	function show(f: SmokedSelectFrame): void {
		// The engine draws a new rect on its next tick, one frame after this
		// one: the rows follow the rect it is drawing now, the previous frame's.
		const drawn = frame;
		frame = f;
		setListRect(f.rect);
		view?.update({ union: f.union });
		if (f.done) ride(null);
		else ride(drawn?.rect ?? f.rect, drawn?.reveal ?? f.reveal);
	}

	function run(step: (t: number) => SmokedSelectFrame, onDone: () => void): void {
		cancelAnimationFrame(raf);
		// Time advances by the same clamped frame step as the engine's springs,
		// so a slow frame delays the timeline instead of skipping past the glass.
		let t = 0;
		let last = -1;
		const loop = (now: number) => {
			if (last >= 0) t += Math.min(Math.max((now - last) / 1000, 0), SPRING_MAX_DT);
			last = now;
			const f = step(t);
			show(f);
			if (f.done) {
				raf = 0;
				onDone();
			} else raf = requestAnimationFrame(loop);
		};
		loop(performance.now());
	}

	function pour(): void {
		cancelAnimationFrame(raf);
		raf = 0;
		settled = false;
		scrollIntoView(listbox.activeIndex);
		syncTrigger();
		const g = measure();
		geometry = g;
		frame = null;
		rtl = !!list && getComputedStyle(list).direction === "rtl";
		if (!view || !g || reduced.current) {
			if (g && view)
				show({
					rect: g.list,
					union: SMOKED_SELECT_REST_UNION,
					reveal: 1,
					snapped: true,
					done: true,
				});
			ride(null);
			settled = true;
			return;
		}
		run(
			(t) => smokedSelectPour(t, g),
			() => (settled = true)
		);
	}

	function retract(): void {
		cancelAnimationFrame(raf);
		raf = 0;
		removeLens();
		const g = geometry;
		if (!view || !g || !listShape || reduced.current) {
			finishClose();
			return;
		}
		const from = frame?.rect ?? g.list;
		const fromUnion = frame?.union ?? SMOKED_SELECT_REST_UNION;
		run((t) => smokedSelectRetract(t, g, from, fromUnion), finishClose);
	}

	async function finishClose(): Promise<void> {
		listShape?.remove();
		listShape = null;
		frame = null;
		geometry = null;
		mounted = false;
		await tick();
		syncTrigger();
	}

	// One view for the button and the list.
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
		untrack(syncTrigger);
		return () => {
			ro?.disconnect();
			cancelAnimationFrame(raf);
			raf = 0;
			view = null;
			triggerShape = listShape = lensShape = null;
			triggerY = NaN;
			v.detach();
		};
	});

	$effect(() => {
		view?.update({ tone, backdrop, reducedMotion: reduced.current });
	});

	$effect(() => {
		void glow;
		void effectiveDisabled;
		untrack(() => {
			syncTrigger();
			listShape?.update({ glow });
		});
	});

	// A resize (the button's width, a font that loaded) re-reads the layout at rest.
	$effect(() => {
		void layoutTick;
		untrack(() => {
			if (raf) return;
			syncTrigger();
			if (open && settled && list) {
				geometry = measure();
				if (geometry) setListRect(geometry.list);
			}
		});
	});

	function removeLens(): void {
		lensShape?.remove();
		lensShape = null;
	}

	// The active option is a raised lens that slides between rows, once the list has settled.
	$effect(() => {
		const v = view;
		const i = open && settled ? listbox.activeIndex : -1;
		void scrollTick;
		void layoutTick;
		const g = glow;
		untrack(() => {
			const row = v && i >= 0 ? rowAt(i) : null;
			const rect =
				row && list && geometry
					? smokedSelectLensRect(
							{
								x: row.offsetLeft,
								y: row.offsetTop,
								width: row.offsetWidth,
								height: row.offsetHeight,
							},
							geometry.list,
							list.scrollTop
						)
					: null;
			if (!v || !rect) {
				removeLens();
				return;
			}
			const spec = {
				kind: "lens" as const,
				rect,
				radius: 12,
				glow: g,
				swell: false,
				press: false,
				layoutFrequency: SMOKED_SELECT_LENS_FREQUENCY,
				layoutDamping: SMOKED_SELECT_LENS_DAMPING,
			};
			if (lensShape) lensShape.update(spec);
			else lensShape = v.addShape(null, spec);
		});
	});

	// ---- rows ----------------------------------------------------------------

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

	// ---- keyboard and pointer --------------------------------------------------

	function isTypeaheadKey(event: KeyboardEvent): boolean {
		return (
			event.key.length === 1 &&
			event.key !== " " &&
			!event.ctrlKey &&
			!event.metaKey &&
			!event.altKey
		);
	}

	function labelAt(index: number): string {
		return options[index]?.label ?? "";
	}

	// Escape is the list's dismiss layer's (and closing never writes `value`).
	function handleOwnKey(event: KeyboardEvent): void {
		if (!open) {
			switch (event.key) {
				case "Enter":
				case " ":
				case "ArrowDown":
					event.preventDefault();
					openList("first");
					return;
				case "ArrowUp":
					event.preventDefault();
					openList("last");
					return;
				default:
					if (isTypeaheadKey(event)) {
						syncActiveToValue();
						listbox.typeahead(event.key, labelAt);
					}
					return;
			}
		}
		switch (event.key) {
			case "ArrowDown":
				event.preventDefault();
				listbox.move(1);
				return;
			case "ArrowUp":
				event.preventDefault();
				listbox.move(-1);
				return;
			case "Home":
				event.preventDefault();
				listbox.moveToEdge("first");
				return;
			case "End":
				event.preventDefault();
				listbox.moveToEdge("last");
				return;
			case "Enter":
			case " ":
				event.preventDefault();
				commitActiveAndClose();
				return;
			case "Tab":
				// Commits the highlighted option like Enter; focus still moves on.
				commitActiveAndClose();
				return;
			default:
				if (isTypeaheadKey(event)) listbox.typeahead(event.key, labelAt);
		}
	}

	function handleKeydown(event: KeyboardEvent & { currentTarget: HTMLButtonElement }): void {
		if (effectiveDisabled) return;
		handleOwnKey(event);
		onkeydown?.(event);
	}

	function handleClick(event: MouseEvent & { currentTarget: HTMLButtonElement }): void {
		if (effectiveDisabled) return;
		if (open) closeList();
		else openList("first");
		onclick?.(event);
	}

	function pick(index: number): void {
		if (!isEnabled(index)) return;
		commitIndex(index);
		closeList();
	}
</script>

<div
	class={cn("fancy-smoked-select relative block h-11 w-full text-sm", className)}
	data-state={open ? "open" : "closed"}
>
	<div
		bind:this={host}
		class="fancy-smoked-select-host"
		data-glass-host=""
		data-glass-tone={tone === "auto" ? undefined : tone}
		data-side={placedSide}
		data-align={align}
		data-mounted={mounted ? "" : undefined}
		data-disabled={effectiveDisabled ? "" : undefined}
	>
		<canvas
			bind:this={canvas}
			class="fancy-smoked-select-canvas"
			aria-hidden="true"
			data-glass-canvas=""
		></canvas>
		<button
			{...rest}
			bind:this={ref}
			type="button"
			id={triggerId}
			role="combobox"
			aria-haspopup="listbox"
			aria-expanded={open}
			aria-controls={open ? listId : undefined}
			aria-activedescendant={open && listbox.activeIndex !== -1
				? optionId(listbox.activeIndex)
				: undefined}
			aria-invalid={effectiveInvalid ? "true" : rest["aria-invalid"]}
			aria-required={effectiveRequired ? "true" : rest["aria-required"]}
			aria-describedby={describedBy}
			aria-label={ariaLabel}
			disabled={effectiveDisabled}
			class="fancy-smoked-select-trigger"
			data-placeholder={selectedOption ? undefined : ""}
			onclick={handleClick}
			onkeydown={handleKeydown}
		>
			<span class="fancy-smoked-select-value">{selectedOption?.label ?? placeholder}</span>
			<svg
				class="fancy-smoked-select-chevron"
				viewBox="0 0 16 16"
				fill="none"
				stroke="currentColor"
				stroke-width="1.6"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<path d="M4 6.5 8 10l4-3.5" />
			</svg>
		</button>
		{#if mounted}
			<div
				bind:this={list}
				id={listId}
				role="listbox"
				aria-label={ariaLabel}
				aria-labelledby={listLabelledBy}
				tabindex="-1"
				class="fancy-smoked-select-list"
				style:height="{listHeight}px"
				data-state={open ? "open" : "closing"}
				inert={!open}
				use:dismissable={{
					onDismiss: closeList,
					exclude: () => [ref],
					active: () => open,
				}}
				onmousedown={(e) => e.preventDefault()}
				onscroll={() => scrollTick++}
			>
				{#each options as option, i (option.value)}
					<!-- svelte-ignore a11y_click_events_have_key_events (the button drives the rows) -->
					<div
						id={optionId(i)}
						role="option"
						tabindex="-1"
						aria-selected={i === selectedIndex}
						aria-disabled={option.disabled ? "true" : undefined}
						class="fancy-smoked-select-option"
						data-active={i === listbox.activeIndex ? "" : undefined}
						onpointermove={() => {
							if (!option.disabled && i !== listbox.activeIndex) listbox.setActive(i);
						}}
						onclick={() => pick(i)}
					>
						<span class="fancy-smoked-select-label">{option.label}</span>
						{#if i === selectedIndex}
							<svg
								class="fancy-smoked-select-check"
								viewBox="0 0 16 16"
								fill="none"
								stroke="currentColor"
								stroke-width="1.8"
								stroke-linecap="round"
								stroke-linejoin="round"
								aria-hidden="true"
							>
								<path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
							</svg>
						{/if}
					</div>
				{/each}
			</div>
		{/if}
	</div>
	{#if name || effectiveRequired}
		<!-- Carries the value in form submission, validation and reset; never shown or focused. -->
		<select
			bind:this={native}
			class="fancy-smoked-select-native"
			{name}
			value={value ?? ""}
			required={effectiveRequired}
			disabled={effectiveDisabled}
			form={rest.form}
			tabindex="-1"
			aria-hidden="true"
			onfocus={() => ref?.focus()}
			onchange={(e) => setValue(e.currentTarget.value)}
		>
			<option value=""></option>
			{#each options as option (option.value)}
				<option value={option.value}>{option.label}</option>
			{/each}
		</select>
	{/if}
</div>

<style>
	/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
	   sets its color-scheme, so they follow the tone the engine resolved; before
	   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
	.fancy-smoked-select {
		--sg-edge-14: light-dark(rgb(23 23 28 / 0.12), rgb(242 241 236 / 0.14));
		--sg-edge-top-16: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.16));
		--sg-halo-55: light-dark(rgb(255 255 255 / 0.72), rgb(16 16 20 / 0.55));
		--sg-ink: light-dark(#17171c, #f2f1ec);
		--sg-ink-32: light-dark(rgb(23 23 28 / 0.54), rgb(242 241 236 / 0.32));
		--sg-ink-56: light-dark(rgb(23 23 28 / 0.72), rgb(242 241 236 / 0.56));
		--sg-ink-70: light-dark(rgb(23 23 28 / 0.82), rgb(242 241 236 / 0.7));
		--sg-ink-78: light-dark(rgb(23 23 28 / 0.89), rgb(242 241 236 / 0.78));
		--sg-line-10: light-dark(rgb(23 23 28 / 0.1), rgb(242 241 236 / 0.1));
		--sg-line-25: light-dark(rgb(23 23 28 / 0.25), rgb(242 241 236 / 0.25));
		--sg-ring: light-dark(#17171c, #f2f1ec);
		--sg-shadow-45: light-dark(rgb(22 24 36 / 0.14), rgb(0 0 0 / 0.45));
		--sg-sheen-06: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.06));
		--sg-sheen-10: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.1));
		--sg-surface-86: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.86));
		--sg-surface-hover-88: light-dark(rgb(255 255 255 / 0.84), rgb(22 22 27 / 0.88));
	}

	[data-glass-host][data-glass-tone="night"] {
		color-scheme: dark;
	}

	[data-glass-host][data-glass-tone="day"] {
		color-scheme: light;
	}

	.fancy-smoked-select {
		color: var(--sg-ink);
		/* The button is as wide as the root (100cqw) even when a wider list
		   widens the host around it. */
		container-type: inline-size;
	}

	/* The glass host: the button and, while mounted, the list. Absolutely
	   positioned so the list overlays what follows; not portalled. */
	.fancy-smoked-select-host {
		position: absolute;
		top: 0;
		inset-inline-start: 0;
		isolation: isolate;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 10px;
		min-width: 100%;
		width: max-content;
		-webkit-tap-highlight-color: transparent;
	}

	.fancy-smoked-select-host[data-align="end"] {
		inset-inline-start: auto;
		inset-inline-end: 0;
		align-items: flex-end;
	}

	.fancy-smoked-select-host[data-align="center"] {
		inset-inline-start: 50%;
		translate: -50% 0;
		align-items: center;
	}

	:global([dir="rtl"]) .fancy-smoked-select-host[data-align="center"] {
		translate: 50% 0;
	}

	.fancy-smoked-select-host[data-side="top"] {
		top: auto;
		bottom: 0;
		flex-direction: column-reverse;
	}

	.fancy-smoked-select-host[data-mounted] {
		z-index: 40;
	}

	.fancy-smoked-select-canvas {
		position: absolute;
		inset: -24px;
		width: calc(100% + 48px);
		height: calc(100% + 48px);
		z-index: -1;
		pointer-events: none;
	}

	.fancy-smoked-select-trigger {
		position: relative;
		display: flex;
		flex: none;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		width: 100cqw;
		height: 2.75rem;
		margin: 0;
		border: 0;
		border-radius: 9999px;
		padding-block: 0;
		padding-inline: 20px 16px;
		background: transparent;
		color: inherit;
		font: inherit;
		text-align: start;
		cursor: pointer;
		touch-action: manipulation;
	}

	.fancy-smoked-select-trigger:disabled {
		cursor: not-allowed;
	}

	.fancy-smoked-select-trigger:focus-visible {
		outline: 2px solid var(--sg-ring);
		outline-offset: 3px;
		box-shadow: 0 0 0 6px var(--sg-halo-55);
	}

	.fancy-smoked-select-value {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	[data-placeholder] > .fancy-smoked-select-value {
		color: var(--sg-ink-56);
	}

	.fancy-smoked-select-chevron {
		flex: none;
		width: 16px;
		height: 16px;
		color: var(--sg-ink-70);
	}

	[data-state="open"] .fancy-smoked-select-chevron {
		rotate: 180deg;
	}

	[data-disabled] {
		opacity: 0.45;
	}

	.fancy-smoked-select-list {
		position: relative;
		flex: none;
		box-sizing: border-box;
		min-width: 100cqw;
		width: max-content;
		max-width: max(100cqw, 20rem);
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 6px;
		border-radius: 18px;
		outline: none;
		scrollbar-width: thin;
		scrollbar-color: var(--sg-line-25) transparent;
	}

	.fancy-smoked-select-list[data-state="closing"] {
		opacity: 0;
	}

	.fancy-smoked-select-option {
		opacity: var(--fancy-smoked-select-reveal, 1);
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		height: 36px;
		padding-inline: 12px;
		border-radius: 12px;
		color: var(--sg-ink-78);
		cursor: pointer;
		user-select: none;
		white-space: nowrap;
	}

	.fancy-smoked-select-option[data-active] {
		color: var(--sg-ink);
	}

	.fancy-smoked-select-option[aria-disabled="true"] {
		color: var(--sg-ink-32);
		cursor: default;
	}

	.fancy-smoked-select-label {
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.fancy-smoked-select-check {
		flex: none;
		width: 14px;
		height: 14px;
		color: var(--sg-ink);
	}

	.fancy-smoked-select-native {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		opacity: 0;
		pointer-events: none;
	}

	@media (prefers-reduced-motion: no-preference) {
		.fancy-smoked-select-chevron {
			transition: rotate var(--ft-duration-base, 300ms)
				var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1));
		}

		.fancy-smoked-select-list {
			transition: opacity var(--ft-duration-fast, 150ms)
				var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
		}

		/* Without the engine the list rises in on its own. */
		.fancy-smoked-select-host:not([data-glass="on"])
			> .fancy-smoked-select-list[data-state="open"] {
			animation: fancy-smoked-select-rise var(--ft-duration-base, 300ms)
				var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1)) both;
		}

		.fancy-smoked-select-host[data-side="top"]:not([data-glass="on"])
			> .fancy-smoked-select-list[data-state="open"] {
			animation-name: fancy-smoked-select-rise-up;
		}
	}

	@keyframes fancy-smoked-select-rise {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}

	@keyframes fancy-smoked-select-rise-up {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}

	/* CSS glass: on the server, before the first frame, and without WebGL2. */
	.fancy-smoked-select-host:not([data-glass="on"]) > .fancy-smoked-select-trigger,
	.fancy-smoked-select-host:not([data-glass="on"]) > .fancy-smoked-select-list {
		background: linear-gradient(180deg, var(--sg-sheen-06), transparent 45%), var(--sg-surface-86);
		box-shadow:
			inset 0 1px 0 var(--sg-edge-top-16),
			inset 0 0 0 1px var(--sg-edge-14),
			0 8px 22px -8px var(--sg-shadow-45);
		-webkit-backdrop-filter: blur(12px) saturate(140%);
		backdrop-filter: blur(12px) saturate(140%);
	}

	.fancy-smoked-select-host:not([data-glass="on"]) > .fancy-smoked-select-trigger:focus-visible {
		box-shadow:
			inset 0 1px 0 var(--sg-edge-top-16),
			inset 0 0 0 1px var(--sg-edge-14),
			0 0 0 6px var(--sg-halo-55);
	}

	@media (hover: hover) and (pointer: fine) {
		.fancy-smoked-select-host:not([data-glass="on"]):not([data-disabled])
			> .fancy-smoked-select-trigger:hover {
			background:
				linear-gradient(180deg, var(--sg-sheen-10), transparent 45%), var(--sg-surface-hover-88);
		}
	}

	.fancy-smoked-select-host:not([data-glass="on"]) .fancy-smoked-select-option[data-active] {
		background: var(--sg-line-10);
		box-shadow: inset 0 0 0 1px var(--sg-edge-14);
	}

	.fancy-smoked-select-host:not([data-glass="on"]) > .fancy-smoked-select-canvas {
		visibility: hidden;
	}

	@media (forced-colors: active) {
		.fancy-smoked-select-canvas {
			display: none;
		}

		.fancy-smoked-select-trigger,
		.fancy-smoked-select-list,
		.fancy-smoked-select-host:not([data-glass="on"]) > .fancy-smoked-select-trigger,
		.fancy-smoked-select-host:not([data-glass="on"]) > .fancy-smoked-select-list {
			background: Field;
			color: FieldText;
			border: 1px solid FieldText;
			box-shadow: none;
			backdrop-filter: none;
		}

		.fancy-smoked-select-option,
		.fancy-smoked-select-chevron,
		.fancy-smoked-select-check,
		[data-placeholder] > .fancy-smoked-select-value {
			color: FieldText;
		}

		.fancy-smoked-select-option[data-active],
		.fancy-smoked-select-host:not([data-glass="on"]) .fancy-smoked-select-option[data-active] {
			background: Highlight;
			color: HighlightText;
			box-shadow: none;
		}

		.fancy-smoked-select-option[data-active] .fancy-smoked-select-check {
			color: HighlightText;
		}

		.fancy-smoked-select-option[aria-disabled="true"] {
			color: GrayText;
		}
	}
</style>
