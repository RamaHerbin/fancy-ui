<script lang="ts">
	import {
		SmokedMenu,
		SmokedMenuTrigger,
		SmokedMenuContent,
		SmokedMenuItem,
	} from "$lib/fancy-ui/smoked-menu";
</script>

<!-- A menu grows from its trigger on any side; it is not portalled, so the stage leaves room. -->
<div
	class="flex w-full flex-wrap items-center justify-center gap-x-48 gap-y-56 rounded-3xl bg-[#0b0b10] px-6 py-52"
>
	<SmokedMenu side="top" align="center" glow="amber">
		<SmokedMenuTrigger>Above</SmokedMenuTrigger>
		<SmokedMenuContent>
			<SmokedMenuItem>Pin</SmokedMenuItem>
			<SmokedMenuItem>Share</SmokedMenuItem>
		</SmokedMenuContent>
	</SmokedMenu>
	<SmokedMenu side="right" glow="magenta">
		<SmokedMenuTrigger>Beside</SmokedMenuTrigger>
		<SmokedMenuContent>
			<SmokedMenuItem>Pin</SmokedMenuItem>
			<SmokedMenuItem>Share</SmokedMenuItem>
		</SmokedMenuContent>
	</SmokedMenu>
</div>
