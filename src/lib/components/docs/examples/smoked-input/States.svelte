<script lang="ts">
	import { SmokedInput } from "$lib/fancy-ui/smoked-input";
</script>

<div class="grid w-full max-w-md gap-4 rounded-3xl bg-[#0b0b10] p-8">
	<SmokedInput label="Default" placeholder="Default" />
	<SmokedInput label="With a value" value="Clear me with the droplet" glow="cyan" />
	<SmokedInput label="Invalid" value="not an email" invalid />
	<SmokedInput label="Read only" value="Read only, still submitted" readonly />
	<SmokedInput label="Disabled" placeholder="Disabled" disabled />
</div>
