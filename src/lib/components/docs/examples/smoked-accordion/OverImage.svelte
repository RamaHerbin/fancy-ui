<script lang="ts">
	import {
		SmokedAccordion,
		SmokedAccordionContent,
		SmokedAccordionItem,
		SmokedAccordionTrigger,
	} from "$lib/fancy-ui/smoked-accordion";

	let photo: HTMLImageElement | undefined = $state();
</script>

<div class="flex w-full items-center justify-center p-6">
	<div class="relative w-full max-w-lg">
		<img
			bind:this={photo}
			src="/landing/trail/04.webp"
			alt=""
			class="aspect-[4/5] w-full rounded-3xl object-cover sm:aspect-[4/3]"
		/>
		<div class="absolute inset-x-5 top-5">
			<SmokedAccordion
				type="single"
				collapsible
				value="route"
				backdrop={photo ?? "none"}
				glow="amber"
			>
				<SmokedAccordionItem value="route">
					<SmokedAccordionTrigger>Route</SmokedAccordionTrigger>
					<SmokedAccordionContent>
						Eleven kilometres along the ridge, then down through the pines to the lake.
					</SmokedAccordionContent>
				</SmokedAccordionItem>
				<SmokedAccordionItem value="weather">
					<SmokedAccordionTrigger>Weather</SmokedAccordionTrigger>
					<SmokedAccordionContent>Clear until four, wind rising after.</SmokedAccordionContent>
				</SmokedAccordionItem>
				<SmokedAccordionItem value="gear">
					<SmokedAccordionTrigger>Gear</SmokedAccordionTrigger>
					<SmokedAccordionContent
						>Two litres of water, a shell, a head torch.</SmokedAccordionContent
					>
				</SmokedAccordionItem>
			</SmokedAccordion>
		</div>
	</div>
</div>
