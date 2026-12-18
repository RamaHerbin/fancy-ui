<script lang="ts" module>
	export type ControlDef =
		| { key: string; type: "range"; label: string; min: number; max: number; step?: number }
		| { key: string; type: "number"; label: string; min?: number; max?: number; step?: number }
		| { key: string; type: "color"; label: string }
		| { key: string; type: "text"; label: string; maxLength?: number }
		| { key: string; type: "boolean"; label: string }
		| { key: string; type: "select"; label: string; options: { value: string; label: string }[] };

	export type PlaygroundValues = Record<string, string | number | boolean>;
</script>

<script lang="ts">
	import { onMount, tick, type Snippet } from "svelte";
	import CodeBlock from "$lib/components/docs/CodeBlock.svelte";
	import { createFrameworkState } from "$lib/stores/framework.svelte.js";
	import type { Framework } from "$lib/inspiration/types.js";
	import type { PortOptions } from "$lib/docs/port-names.js";
	import { buildExportBlock, serializePlayground } from "$lib/docs/playground-code.js";
	import { pt } from "$lib/docs/playground-text.js";

	interface Props {
		controls: ControlDef[];
		initialValues: PlaygroundValues;
		preview: Snippet<[PlaygroundValues]>;
		/** The component as the package exports it (`Button`, `CopyButton`); without it there is no export block. */
		component?: string;
		slug?: string;
		/** What an agent must respect, e.g. "Mount it in a sized container." */
		constraints?: string[];
		/** Names to import per framework when more than the component itself (defaults to it). */
		importNames?: Partial<Record<Framework, string[]>>;
		/** Text between the tags of the generated usage. */
		children?: string;
		/** A value whose text is the usage's children rather than an attribute. */
		childrenKey?: string;
		/** Props written even when unchanged (required props). */
		required?: string[];
		/** Callbacks written into the usage, Svelte names (`onclick`) with a handler identifier. */
		callbacks?: { name: string; handler: string }[];
		ports?: PortOptions;
		/** For components used through a function call: write the code from the values. */
		codeFor?: (values: PlaygroundValues, framework: Framework) => string | null;
	}

	let {
		controls,
		initialValues,
		preview,
		component,
		slug,
		constraints = [],
		importNames,
		children,
		childrenKey,
		required,
		callbacks,
		ports,
		codeFor,
	}: Props = $props();

	// The framework store hydrates in the browser; read it after mount so the
	// prerendered markup (Svelte) matches the first client render.
	const frameworkState = createFrameworkState();
	let mounted = $state(false);
	onMount(() => (mounted = true));
	const framework = $derived<Framework>(mounted ? frameworkState.framework : "svelte");

	let panelOpen = $state(false);
	// Seed only: the playground owns `values` after mount and `reset()` re-reads the prop.
	// svelte-ignore state_referenced_locally
	let values = $state<PlaygroundValues>({ ...initialValues });

	let customizeButtonRef: HTMLButtonElement | undefined = $state();
	let closePanelButtonRef: HTMLButtonElement | undefined = $state();

	function reset() {
		values = { ...initialValues };
	}

	// Derived from the values, so Reset restores the code with them.
	const exportBlock = $derived(
		component === undefined
			? null
			: buildExportBlock({
					framework,
					importNames: importNames?.[framework] ?? [component],
					code: serializePlayground({
						framework,
						component,
						values,
						initialValues,
						children,
						childrenKey,
						required,
						callbacks,
						ports,
						codeFor,
					}),
					constraints,
				})
	);

	// Focus moves only on a real open or close, never on mount: a docs page must
	// load at the top with nothing focused. The tick lets the panel drop `inert`
	// before its close button takes focus.
	async function openPanel() {
		panelOpen = true;
		await tick();
		closePanelButtonRef?.focus({ preventScroll: true });
	}

	function closePanel() {
		if (!panelOpen) return;
		panelOpen = false;
		customizeButtonRef?.focus({ preventScroll: true });
	}
</script>

<svelte:window
	onkeydown={(e) => {
		if (e.key === "Escape") closePanel();
	}}
/>

<!-- The demo stage is a centring flex row: without `min-w-0` the playground takes
     the width of its longest code line and spills out of the column. -->
<div class="max-w-full min-w-0">
	<!-- Preview card -->
	<div class="bg-card max-w-full min-w-0 rounded-xl border">
		<div class="flex min-h-48 items-center justify-center p-8">
			{@render preview(values)}
		</div>
		<!-- Code for an agent: follows the controls and the framework switch -->
		{#if exportBlock}
			<div class="min-w-0 border-t px-4 py-3" data-playground-export data-slug={slug}>
				<p class="mb-1 text-sm font-medium">{pt("playground.exportTitle")}</p>
				<p class="text-muted-foreground mb-2 text-xs">{pt("playground.exportHint")}</p>
				<CodeBlock code={exportBlock} lang="text" />
			</div>
		{/if}
		<!-- Footer bar -->
		<div class="flex items-center justify-between border-t px-4 py-3">
			<span class="text-sm font-medium">Playground</span>
			<button
				bind:this={customizeButtonRef}
				onclick={openPanel}
				class="bg-secondary text-secondary-foreground hover:bg-secondary/80 inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors"
			>
				<svg
					xmlns="http://www.w3.org/2000/svg"
					width="14"
					height="14"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
				>
					<path
						d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"
					/>
					<circle cx="12" cy="12" r="3" />
				</svg>
				Customize
			</button>
		</div>
	</div>

	<!-- Backdrop -->
	{#if panelOpen}
		<button
			class="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
			onclick={closePanel}
			aria-label="Close panel"
		></button>
	{/if}

	<!-- Side panel -->
	<div
		role="dialog"
		aria-modal={panelOpen}
		aria-label="Customize props"
		inert={!panelOpen}
		class="bg-background fixed top-0 right-0 z-50 flex h-full w-80 flex-col border-l transition-transform duration-300 {panelOpen
			? 'translate-x-0'
			: 'translate-x-full'}"
	>
		<!-- Panel header -->
		<div class="flex h-14 shrink-0 items-center justify-between border-b px-4">
			<span class="font-semibold">Customize</span>
			<div class="flex items-center gap-2">
				<button
					onclick={reset}
					class="text-muted-foreground hover:text-foreground text-sm transition-colors"
				>
					Reset
				</button>
				<button
					bind:this={closePanelButtonRef}
					onclick={closePanel}
					class="text-muted-foreground hover:text-foreground transition-colors"
					aria-label="Close"
				>
					<svg
						xmlns="http://www.w3.org/2000/svg"
						width="18"
						height="18"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
					>
						<path d="M18 6 6 18" />
						<path d="m6 6 12 12" />
					</svg>
				</button>
			</div>
		</div>

		<!-- Controls list -->
		<div class="flex-1 space-y-5 overflow-y-auto p-4">
			{#each controls as def}
				<div>
					{#if def.type === "range"}
						<div class="mb-1.5 flex items-center justify-between">
							<label class="text-sm font-medium" for="ctrl-{def.key}">{def.label}</label>
							<span class="text-muted-foreground text-sm tabular-nums">{values[def.key]}</span>
						</div>
						<input
							id="ctrl-{def.key}"
							type="range"
							min={def.min}
							max={def.max}
							step={def.step ?? 1}
							value={values[def.key] as number}
							oninput={(e) => (values[def.key] = Number(e.currentTarget.value))}
							class="accent-foreground w-full"
						/>
					{:else if def.type === "number"}
						<label class="mb-1.5 block text-sm font-medium" for="ctrl-{def.key}">{def.label}</label>
						<input
							id="ctrl-{def.key}"
							type="number"
							min={def.min}
							max={def.max}
							step={def.step ?? 1}
							value={values[def.key] as number}
							oninput={(e) => (values[def.key] = Number(e.currentTarget.value))}
							class="border-input bg-background w-full rounded-md border px-3 py-1.5 text-sm"
						/>
					{:else if def.type === "color"}
						<div class="mb-1.5 flex items-center justify-between">
							<label class="text-sm font-medium" for="ctrl-{def.key}">{def.label}</label>
							<span class="text-muted-foreground text-sm">{values[def.key]}</span>
						</div>
						<input
							id="ctrl-{def.key}"
							type="color"
							value={values[def.key] as string}
							oninput={(e) => (values[def.key] = e.currentTarget.value)}
							class="h-9 w-full cursor-pointer rounded-md border"
						/>
					{:else if def.type === "text"}
						<label class="mb-1.5 block text-sm font-medium" for="ctrl-{def.key}">{def.label}</label>
						<input
							id="ctrl-{def.key}"
							type="text"
							maxlength={def.maxLength}
							value={values[def.key] as string}
							oninput={(e) => (values[def.key] = e.currentTarget.value)}
							class="border-input bg-background w-full rounded-md border px-3 py-1.5 text-sm"
						/>
					{:else if def.type === "boolean"}
						<div class="flex items-center justify-between">
							<label class="text-sm font-medium" for="ctrl-{def.key}">{def.label}</label>
							<button
								id="ctrl-{def.key}"
								role="switch"
								aria-checked={values[def.key] as boolean}
								aria-label={def.label}
								onclick={() => (values[def.key] = !values[def.key])}
								class="relative inline-flex h-6 w-11 items-center rounded-full transition-colors {values[
									def.key
								]
									? 'bg-foreground'
									: 'bg-muted'}"
							>
								<span
									class="bg-background inline-block h-4 w-4 transform rounded-full transition-transform {values[
										def.key
									]
										? 'translate-x-6'
										: 'translate-x-1'}"
								></span>
							</button>
						</div>
					{:else if def.type === "select"}
						<label class="mb-1.5 block text-sm font-medium" for="ctrl-{def.key}">{def.label}</label>
						<select
							id="ctrl-{def.key}"
							value={values[def.key] as string}
							onchange={(e) => (values[def.key] = e.currentTarget.value)}
							class="border-input bg-background w-full rounded-md border px-3 py-1.5 text-sm"
						>
							{#each def.options as opt}
								<option value={opt.value}>{opt.label}</option>
							{/each}
						</select>
					{/if}
				</div>
			{/each}
		</div>
	</div>
</div>
