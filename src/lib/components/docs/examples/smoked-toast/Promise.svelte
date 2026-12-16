<script lang="ts">
	import { SmokedButton } from "$lib/fancy-ui/smoked-button";
	import { SmokedToaster, smokedToast } from "$lib/fancy-ui/smoked-toast";

	function upload(succeed: boolean) {
		const work = new Promise<number>((resolve, reject) =>
			setTimeout(() => (succeed ? resolve(12) : reject(new Error("timeout"))), 1800)
		);
		smokedToast.promise(work, {
			loading: { title: "Uploading 12 photos…", description: "Keep this tab open." },
			success: (n) => ({ title: `${n} photos uploaded`, description: "Added to Summer." }),
			error: { title: "Upload stopped", description: "The server did not answer in time." },
		});
	}
</script>

<div class="flex w-full flex-wrap items-center justify-center gap-3 px-4 py-12">
	<SmokedButton onclick={() => upload(true)}>Upload</SmokedButton>
	<SmokedButton onclick={() => upload(false)}>Upload (fails)</SmokedButton>
</div>

<SmokedToaster />
