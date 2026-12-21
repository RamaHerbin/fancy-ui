import { BgSea } from "fancy-ui-react";

export function BgSeaExample() {
	return (
		<div className="relative h-96 w-full overflow-hidden rounded-xl">
			<BgSea>
				<div className="flex h-full items-end p-8">
					<h2 className="text-3xl font-medium tracking-tight text-white">Low tide, last light</h2>
				</div>
			</BgSea>
		</div>
	);
}
