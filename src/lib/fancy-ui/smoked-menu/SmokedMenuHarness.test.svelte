<!-- Test-only rig: a menu with every item kind. Not collected by Vitest. -->
<script lang="ts">
	import {
		SmokedMenu,
		SmokedMenuTrigger,
		SmokedMenuContent,
		SmokedMenuItem,
		SmokedMenuCheckboxItem,
		SmokedMenuRadioGroup,
		SmokedMenuRadioItem,
		SmokedMenuLabel,
		SmokedMenuSeparator,
		SmokedMenuSub,
		SmokedMenuSubTrigger,
		SmokedMenuSubContent,
	} from "./index.js";

	let {
		open = $bindable(false),
		checked = $bindable(false),
		value = $bindable("a"),
		onSelect,
		dir,
		tone,
	}: {
		open?: boolean;
		checked?: boolean;
		value?: string;
		onSelect?: (label: string) => void;
		dir?: "ltr" | "rtl";
		tone?: "auto" | "night" | "day";
	} = $props();
</script>

<div {dir} style={dir === "rtl" ? "direction: rtl" : undefined}>
	<SmokedMenu bind:open {tone}>
		<SmokedMenuTrigger>Actions</SmokedMenuTrigger>
		<SmokedMenuContent>
			<SmokedMenuItem shortcut="⌘N" onSelect={() => onSelect?.("New")}>New</SmokedMenuItem>
			<SmokedMenuItem disabled onSelect={() => onSelect?.("Locked")}>Locked</SmokedMenuItem>
			<SmokedMenuSub>
				<SmokedMenuSubTrigger>More</SmokedMenuSubTrigger>
				<SmokedMenuSubContent>
					<SmokedMenuItem onSelect={() => onSelect?.("Deep")}>Deep</SmokedMenuItem>
					<SmokedMenuItem onSelect={() => onSelect?.("Deeper")}>Deeper</SmokedMenuItem>
				</SmokedMenuSubContent>
			</SmokedMenuSub>
			<SmokedMenuSeparator />
			<SmokedMenuCheckboxItem bind:checked>Grid</SmokedMenuCheckboxItem>
			<SmokedMenuLabel>Size</SmokedMenuLabel>
			<SmokedMenuRadioGroup bind:value label="Size">
				<SmokedMenuRadioItem value="a">Small</SmokedMenuRadioItem>
				<SmokedMenuRadioItem value="b">Large</SmokedMenuRadioItem>
			</SmokedMenuRadioGroup>
			<SmokedMenuItem variant="destructive" onSelect={() => onSelect?.("Delete")}
				>Delete</SmokedMenuItem
			>
		</SmokedMenuContent>
	</SmokedMenu>
</div>
