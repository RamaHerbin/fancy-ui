<script lang="ts">
	import { SmokedGroup, SmokedGroupItem } from "$lib/fancy-ui/smoked-group";

	const actions = [
		{ label: "Bold", glyph: "B", cls: "font-bold" },
		{ label: "Italic", glyph: "I", cls: "italic font-serif" },
		{ label: "Underline", glyph: "U", cls: "underline" },
		{ label: "Strikethrough", glyph: "S", cls: "line-through" },
	];
</script>

<div class="flex w-full flex-col items-center justify-center gap-3 p-10">
	<SmokedGroup toolbar label="Text formatting" glow="cyan" size="sm">
		{#each actions as action (action.label)}
			<SmokedGroupItem aria-label={action.label} class="w-11 px-0 text-base">
				<span class={action.cls} aria-hidden="true">{action.glyph}</span>
			</SmokedGroupItem>
		{/each}
		<SmokedGroupItem disabled aria-label="Link">
			<span aria-hidden="true">Link</span>
		</SmokedGroupItem>
	</SmokedGroup>
	<p class="text-muted-foreground text-xs">Tab in once, then use the arrow keys, Home and End.</p>
</div>
