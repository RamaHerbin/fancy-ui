<script lang="ts">
	import { onDestroy } from "svelte";
	import { createSoundEngine, type SoundEngine } from "$lib/fancy-ui/sound/engine.js";
	import { validateSoundTheme } from "$lib/fancy-ui/sound/themes.js";
	import {
		SOUND_CUES,
		type SoundCue,
		type SoundThemeDefinition,
		type SoundThemeName,
	} from "$lib/fancy-ui/sound/types.js";
	import {
		NOISE_KNOBS,
		OSCILLATOR_KNOBS,
		encodeWav,
		namedTheme,
		recipeFromEditable,
		recipeLiteral,
		renderCue,
		toEditable,
		type EditableLayer,
		type Knob,
	} from "./bench.js";

	type Side = "A" | "B";
	const SIDE_THEME: Record<Side, SoundThemeName> = { A: "fancy", B: "round" };

	function originalLayers(cue: SoundCue): EditableLayer[] {
		return namedTheme(SIDE_THEME.B).cues[cue].layers.map(toEditable);
	}

	let edits = $state(
		Object.fromEntries(SOUND_CUES.map((cue) => [cue, originalLayers(cue)])) as Record<
			SoundCue,
			EditableLayer[]
		>
	);
	let volume = $state(0.5);
	let started = $state(false);
	let nextSide = $state(
		Object.fromEntries(SOUND_CUES.map((cue) => [cue, "A"])) as Record<SoundCue, Side>
	);
	let lastPlayed = $state<Partial<Record<SoundCue, string>>>({});
	let message = $state("");

	const editedTheme = $derived.by<SoundThemeDefinition>(() => ({
		name: SIDE_THEME.B,
		cues: Object.fromEntries(
			SOUND_CUES.map((cue) => [cue, recipeFromEditable(edits[cue])])
		) as SoundThemeDefinition["cues"],
	}));
	const problems = $derived(validateSoundTheme(editedTheme));

	function themeFor(side: Side): SoundThemeDefinition {
		return side === "A" ? namedTheme(SIDE_THEME.A) : editedTheme;
	}

	let engine: SoundEngine | null = null;
	async function ready(): Promise<SoundEngine> {
		engine ??= createSoundEngine({ canCreateContext: () => true, masterVolume: volume });
		const ok = await engine.unlock();
		if (!started && ok) {
			// The output limiter is quieter for its first few hundred
			// milliseconds; let it settle before the first cue.
			await new Promise((resolve) => setTimeout(resolve, 400));
		}
		started = ok;
		if (!ok) message = `Audio is not available: ${engine.lastError ?? engine.state}`;
		return engine;
	}

	async function play(cue: SoundCue, side: Side): Promise<void> {
		const e = await ready();
		e.setMasterVolume(volume);
		e.setTheme(themeFor(side));
		if (e.play(cue)) lastPlayed[cue] = `${side} (${SIDE_THEME[side]})`;
	}

	async function playAB(cue: SoundCue): Promise<void> {
		const side = nextSide[cue];
		await play(cue, side);
		nextSide[cue] = side === "A" ? "B" : "A";
	}

	async function playBoth(cue: SoundCue): Promise<void> {
		await play(cue, "A");
		await new Promise((resolve) => setTimeout(resolve, 450));
		await play(cue, "B");
	}

	function setKnob(cue: SoundCue, index: number, key: Knob["key"], value: number): void {
		const layer = edits[cue][index];
		if (!layer || !Number.isFinite(value)) return;
		(layer as unknown as Record<string, number>)[key] = value;
	}

	function setWave(cue: SoundCue, index: number, wave: EditableLayer["wave"]): void {
		const layer = edits[cue][index];
		if (layer) layer.wave = wave;
	}

	function reset(cue: SoundCue): void {
		edits[cue] = originalLayers(cue);
		message = `${cue}: back to the round recipe.`;
	}

	async function copyRecipe(cue: SoundCue): Promise<void> {
		const text = recipeLiteral(cue, editedTheme.cues[cue]);
		try {
			await navigator.clipboard.writeText(text);
			message = `${cue}: recipe copied.`;
		} catch {
			message = `${cue}: the clipboard refused; copy the literal shown under the cue.`;
		}
	}

	async function exportWav(cue: SoundCue, side: Side): Promise<void> {
		try {
			const samples = await renderCue(themeFor(side), cue, volume);
			const url = URL.createObjectURL(encodeWav(samples));
			const link = document.createElement("a");
			link.href = url;
			link.download = `${SIDE_THEME[side]}-${cue}.wav`;
			link.click();
			setTimeout(() => URL.revokeObjectURL(url), 1000);
			message = `${link.download} rendered.`;
		} catch (err) {
			message = `Render failed: ${err instanceof Error ? err.message : String(err)}`;
		}
	}

	function knobsFor(layer: EditableLayer): Knob[] {
		return layer.kind === "noise" ? NOISE_KNOBS : OSCILLATOR_KNOBS;
	}

	function format(value: number, knob: Knob): string {
		if (
			value === 0 &&
			(knob.key === "cutoff" || knob.key === "cutoffEnd" || knob.key === "frequencyRebound")
		)
			return "off";
		const digits = knob.step < 1 ? 2 : 0;
		return `${value.toFixed(digits)}${knob.unit ? ` ${knob.unit}` : ""}`;
	}

	onDestroy(() => engine?.dispose());
</script>

<svelte:head>
	<title>Sound bench</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<main class="bg-background text-foreground mx-auto max-w-6xl px-4 py-8">
	<header class="mb-6 flex flex-col gap-3">
		<h1 class="text-2xl font-semibold">Sound bench</h1>
		<p class="text-muted-foreground max-w-3xl text-sm">
			Dev only. A is the default theme (fancy), B is the round theme with the knobs below applied.
			Knobs change B in this tab only; copy a cue's recipe to keep it. Every control is a native
			button, slider or select, so Tab, Space, Enter and the arrow keys drive the whole page.
		</p>
		<div class="flex flex-wrap items-center gap-4">
			<button
				type="button"
				class="border-border hover:bg-muted focus-visible:ring-ring rounded-md border px-3 py-1.5 text-sm focus-visible:ring-2 focus-visible:outline-none"
				onclick={() => void ready()}
			>
				{started ? "Audio running" : "Start audio"}
			</button>
			<label class="flex items-center gap-2 text-sm">
				Volume
				<input
					type="range"
					min="0"
					max="1"
					step="0.05"
					bind:value={volume}
					onchange={() => engine?.setMasterVolume(volume)}
				/>
				<output class="w-10 tabular-nums">{volume.toFixed(2)}</output>
			</label>
		</div>
		<p class="text-sm" role="status" aria-live="polite">{message}</p>
		{#if problems.length > 0}
			<ul class="text-destructive text-sm" aria-label="Recipe problems">
				{#each problems as problem (problem)}
					<li>{problem}</li>
				{/each}
			</ul>
		{/if}
	</header>

	<div class="grid gap-6 md:grid-cols-2">
		{#each SOUND_CUES as cue (cue)}
			<section class="border-border rounded-lg border p-4" aria-labelledby="cue-{cue}">
				<div class="mb-3 flex flex-wrap items-center gap-2">
					<h2 id="cue-{cue}" class="mr-auto font-mono text-base font-semibold">{cue}</h2>
					<button
						type="button"
						class="border-border hover:bg-muted focus-visible:ring-ring rounded-md border px-2.5 py-1 text-sm focus-visible:ring-2 focus-visible:outline-none"
						onclick={() => void play(cue, "A")}>Play A</button
					>
					<button
						type="button"
						class="border-border hover:bg-muted focus-visible:ring-ring rounded-md border px-2.5 py-1 text-sm focus-visible:ring-2 focus-visible:outline-none"
						onclick={() => void play(cue, "B")}>Play B</button
					>
					<button
						type="button"
						class="border-border hover:bg-muted focus-visible:ring-ring rounded-md border px-2.5 py-1 text-sm focus-visible:ring-2 focus-visible:outline-none"
						aria-label="A/B toggle for {cue}: plays {nextSide[cue]} next"
						onclick={() => void playAB(cue)}>A/B → {nextSide[cue]}</button
					>
					<button
						type="button"
						class="border-border hover:bg-muted focus-visible:ring-ring rounded-md border px-2.5 py-1 text-sm focus-visible:ring-2 focus-visible:outline-none"
						onclick={() => void playBoth(cue)}>A then B</button
					>
				</div>
				<p class="text-muted-foreground mb-3 text-xs" aria-live="polite">
					{lastPlayed[cue] ? `Last played: ${lastPlayed[cue]}` : "Not played yet"}
				</p>

				{#each edits[cue] as layer, index (index)}
					<fieldset class="border-border mb-3 rounded-md border p-3">
						<legend class="px-1 text-xs font-medium">
							Layer {index + 1}: {layer.kind === "noise" ? "noise" : layer.wave}
						</legend>
						{#if layer.kind === "oscillator"}
							<label class="mb-2 flex items-center gap-2 text-xs">
								Wave
								<select
									class="border-border bg-background rounded border px-1 py-0.5"
									value={layer.wave}
									onchange={(e) =>
										setWave(cue, index, e.currentTarget.value as EditableLayer["wave"])}
								>
									<option value="sine">sine</option>
									<option value="triangle">triangle</option>
								</select>
							</label>
						{/if}
						<div class="grid gap-y-1">
							{#each knobsFor(layer) as knob (knob.key)}
								<label class="grid grid-cols-[7rem_1fr_4.5rem] items-center gap-2 text-xs">
									<span>{knob.label}</span>
									<input
										type="range"
										min={knob.min}
										max={knob.max}
										step={knob.step}
										value={layer[knob.key] as number}
										oninput={(e) => setKnob(cue, index, knob.key, Number(e.currentTarget.value))}
									/>
									<output class="text-right tabular-nums"
										>{format(layer[knob.key] as number, knob)}</output
									>
								</label>
							{/each}
						</div>
					</fieldset>
				{/each}

				<div class="flex flex-wrap gap-2">
					<button
						type="button"
						class="border-border hover:bg-muted focus-visible:ring-ring rounded-md border px-2.5 py-1 text-xs focus-visible:ring-2 focus-visible:outline-none"
						onclick={() => void copyRecipe(cue)}>Copy recipe</button
					>
					<button
						type="button"
						class="border-border hover:bg-muted focus-visible:ring-ring rounded-md border px-2.5 py-1 text-xs focus-visible:ring-2 focus-visible:outline-none"
						onclick={() => void exportWav(cue, "A")}>Export A .wav</button
					>
					<button
						type="button"
						class="border-border hover:bg-muted focus-visible:ring-ring rounded-md border px-2.5 py-1 text-xs focus-visible:ring-2 focus-visible:outline-none"
						onclick={() => void exportWav(cue, "B")}>Export B .wav</button
					>
					<button
						type="button"
						class="border-border hover:bg-muted focus-visible:ring-ring rounded-md border px-2.5 py-1 text-xs focus-visible:ring-2 focus-visible:outline-none"
						onclick={() => reset(cue)}>Reset B</button
					>
				</div>
				<details class="mt-2 text-xs">
					<summary class="cursor-pointer">Recipe literal</summary>
					<pre class="bg-muted mt-1 max-h-64 overflow-auto rounded p-2">{recipeLiteral(
							cue,
							editedTheme.cues[cue]
						)}</pre>
				</details>
			</section>
		{/each}
	</div>
</main>
