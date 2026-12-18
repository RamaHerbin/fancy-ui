<script lang="ts">
	import { LiquidText } from "$lib/fancy-ui/liquid-text";
</script>

<!-- No fontSize: the text auto-fits the wrapper's width, so it never overflows a narrow screen. -->
<div class="w-full max-w-lg">
	<LiquidText text="Liquid" />
</div>
