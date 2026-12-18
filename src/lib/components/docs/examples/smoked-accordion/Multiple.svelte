<script lang="ts">
	import {
		SmokedAccordion,
		SmokedAccordionContent,
		SmokedAccordionItem,
		SmokedAccordionTrigger,
	} from "$lib/fancy-ui/smoked-accordion";

	let value = $state<string | string[]>(["shipping", "returns"]);

	const items = [
		{ value: "orders", title: "Orders", body: "Every order, its status and its invoice." },
		{
			value: "shipping",
			title: "Shipping",
			body: "Parcels leave within two working days and arrive in three to five.",
		},
		{ value: "payments", title: "Payments", body: "Cards, bank transfer and gift cards." },
		{
			value: "returns",
			title: "Returns",
			body: "Thirty days, free, from any drop-off point. The refund lands once the parcel is scanned.",
		},
		{ value: "account", title: "Account", body: "Your address book, sign-in and alerts." },
	];
</script>

<div class="flex w-full justify-center px-4 py-10">
	<SmokedAccordion type="multiple" bind:value glow="cyan" class="max-w-md">
		{#each items as item (item.value)}
			<SmokedAccordionItem value={item.value}>
				<SmokedAccordionTrigger>{item.title}</SmokedAccordionTrigger>
				<SmokedAccordionContent>{item.body}</SmokedAccordionContent>
			</SmokedAccordionItem>
		{/each}
	</SmokedAccordion>
</div>
