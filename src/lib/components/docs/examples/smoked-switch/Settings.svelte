<script lang="ts">
	import { SmokedSwitch } from "$lib/fancy-ui/smoked-switch";

	let sync = $state(true);
	let alerts = $state(false);
	let beta = $state(true);
</script>

<div class="flex w-full items-center justify-center p-8">
	<div class="flex w-full max-w-sm flex-col gap-1 rounded-2xl bg-[#0d0d11] p-3 text-[#f2f1ec]">
		<SmokedSwitch
			name="sync"
			bind:checked={sync}
			glow="cyan"
			class="w-full flex-row-reverse justify-between px-3 py-2.5"
		>
			Sync over mobile data
		</SmokedSwitch>
		<SmokedSwitch
			name="alerts"
			bind:checked={alerts}
			glow="amber"
			class="w-full flex-row-reverse justify-between px-3 py-2.5"
		>
			Price alerts
		</SmokedSwitch>
		<SmokedSwitch
			name="beta"
			bind:checked={beta}
			disabled
			class="w-full flex-row-reverse justify-between px-3 py-2.5"
		>
			Early features (locked)
		</SmokedSwitch>
	</div>
</div>
