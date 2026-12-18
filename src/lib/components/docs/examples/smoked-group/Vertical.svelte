<script lang="ts">
	import { SmokedGroup, SmokedGroupItem } from "$lib/fancy-ui/smoked-group";
</script>

<div class="flex w-full items-center justify-center p-10">
	<SmokedGroup orientation="vertical" label="Zoom" glow="magenta" class="w-40">
		<SmokedGroupItem>Zoom in</SmokedGroupItem>
		<SmokedGroupItem>Fit</SmokedGroupItem>
		<SmokedGroupItem>Zoom out</SmokedGroupItem>
	</SmokedGroup>
</div>
