<script lang="ts">
	import SiteFonts from "$lib/components/site/SiteFonts.svelte";
	import DemoRenderer from "$lib/components/docs/DemoRenderer.svelte";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();
</script>

<SiteFonts />

<!-- No site shell class: its palette is fixed dark, while the docs palette
     follows the page's theme, so a light recording is light and a theme switch
     shows. -->
<div
	data-clip-stage
	class="bg-background text-foreground relative flex h-dvh w-dvw items-center justify-center overflow-hidden p-8"
>
	<div class="flex w-full max-w-3xl items-center justify-center">
		<DemoRenderer slug={data.component.slug} />
	</div>
</div>
