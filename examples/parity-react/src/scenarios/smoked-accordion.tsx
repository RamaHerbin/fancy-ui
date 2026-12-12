// Mirrors src/lib/components/docs/examples/smoked-accordion/BasicUsage.svelte (backdrop "none" keeps the capture deterministic).
import {
	SmokedAccordion,
	SmokedAccordionContent,
	SmokedAccordionItem,
	SmokedAccordionTrigger,
} from "fancy-ui-react";

const items = [
	{
		value: "light",
		title: "Where does the light come from?",
		body: "From inside the glass. A press lights the tile from the point you touched, and the light spreads through the thickness before it fades.",
	},
	{
		value: "slab",
		title: "Why do the closed tiles look like one piece?",
		body: "They are drawn as one slab: closed neighbours are joined with no seam, and only a hairline marks where one item ends.",
	},
	{
		value: "part",
		title: "What happens when one opens?",
		body: "The slab parts around it. The open tile stands alone with a gap on both sides, reaches a little past its height, then settles.",
	},
	{
		value: "keys",
		title: "Can I use the keyboard?",
		body: "Tab reaches each trigger; the up and down arrows move between them, Home and End jump to the ends, Enter or Space opens.",
	},
];

export default function Scenario() {
	return (
		<div className="flex w-full justify-center px-4 py-12">
			<SmokedAccordion
				type="single"
				collapsible
				defaultValue="part"
				backdrop="none"
				className="max-w-md"
			>
				{items.map((item) => (
					<SmokedAccordionItem key={item.value} value={item.value}>
						<SmokedAccordionTrigger>{item.title}</SmokedAccordionTrigger>
						<SmokedAccordionContent>{item.body}</SmokedAccordionContent>
					</SmokedAccordionItem>
				))}
			</SmokedAccordion>
		</div>
	);
}
