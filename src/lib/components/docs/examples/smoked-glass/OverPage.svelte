<script lang="ts">
	import { SmokedGlass } from "$lib/fancy-ui/smoked-glass";

	const notes = [
		{ hue: "#8b5cf6", title: "Moonrise", body: "A violet rise over the harbour, slow and low." },
		{ hue: "#22d3ee", title: "Tide tables", body: "High water at 21:40, a long slack after it." },
		{ hue: "#f5b544", title: "Lanterns", body: "Amber along the quay, one by one from the east." },
		{ hue: "#34d399", title: "Night ferry", body: "Green light to starboard, the last crossing." },
		{
			hue: "#e040fb",
			title: "Neon rain",
			body: "Magenta on wet stone, the signs reflected twice.",
		},
		{ hue: "#3b6bff", title: "Blue hour", body: "The sky holds its colour a few minutes longer." },
	];
</script>

<div class="flex w-full justify-center p-4">
	<!-- A scrolling feed under a sticky glass bar: the bar follows the page live. -->
	<div
		class="border-border bg-background relative h-[26rem] w-full max-w-md overflow-y-auto rounded-3xl border"
	>
		<div class="sticky top-0 z-10 px-4 pt-4">
			<SmokedGlass
				backdrop="page"
				refresh="live"
				smoke={0.5}
				frost={0.35}
				class="rounded-2xl px-5 py-3"
			>
				<div class="flex items-center justify-between gap-4">
					<span class="text-sm font-semibold tracking-tight">Harbour log</span>
					<!-- Muted ink per tone: by day a solid grey that keeps 4.5:1 at the contrast floor. -->
					<span
						class="font-mono text-[11px] tracking-[0.2em] text-[color:light-dark(#3a3a40,rgb(242_241_236/0.6))] uppercase"
						>Scroll</span
					>
				</div>
			</SmokedGlass>
		</div>
		<ul class="flex flex-col gap-4 px-4 pt-4 pb-6">
			{#each notes as note (note.title)}
				<li
					class="text-foreground rounded-2xl p-5"
					style="background: linear-gradient(135deg, {note.hue}, transparent 85%), color-mix(in srgb, {note.hue} 14%, transparent);"
				>
					<p class="text-lg font-semibold tracking-tight">{note.title}</p>
					<p class="mt-1 text-sm opacity-80">{note.body}</p>
				</li>
			{/each}
		</ul>
	</div>
</div>
