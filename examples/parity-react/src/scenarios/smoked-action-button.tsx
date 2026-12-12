// Mirrors src/lib/components/docs/examples/smoked-action-button/BasicUsage.svelte (captured idle, before any press).
import { SmokedActionButton } from "fancy-ui-react";

const publish = () => new Promise((resolve) => setTimeout(resolve, 1800));

export default function Scenario() {
	return (
		<div className="flex w-full items-center justify-center p-10">
			<SmokedActionButton onAction={publish} pendingLabel="Publishing" successLabel="Published">
				Publish
			</SmokedActionButton>
		</div>
	);
}
