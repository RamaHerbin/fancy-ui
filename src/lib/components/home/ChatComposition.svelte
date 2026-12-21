<!--
	ChatComposition — an AI chat surface from the library's chat family, with
	seeded turns. Nothing streams and nothing is sent: the composer keeps the
	most recent message locally.
-->
<script lang="ts">
	import { ChatPanel } from "$lib/fancy-ui/chat-panel/index.js";
	import { ChatMessage } from "$lib/fancy-ui/chat-message/index.js";
	import { ThinkingIndicator } from "$lib/fancy-ui/thinking-indicator/index.js";
	import { Composer, ComposerInput, ComposerSubmit } from "$lib/fancy-ui/composer/index.js";

	let message = $state("");
</script>

<div class="chat">
	<ChatPanel label="Example conversation">
		{#snippet header()}
			<div class="head">
				<span class="dot" aria-hidden="true"></span>
				Launch notes
			</div>
		{/snippet}

		<div class="turns">
			<ChatMessage role="user" content="What changed in pagination?" />
			<ChatMessage
				role="assistant"
				content="The active tab slides between pages. Only the digits that change roll into place."
			/>
			{#if message}
				<ChatMessage role="user" content={message} markdown={false} />
			{:else}
				<ThinkingIndicator status="Checking the release diff" elapsedMs={4200} />
			{/if}
		</div>

		{#snippet composer()}
			<div class="foot">
				<Composer onSubmit={({ text }) => (message = text)}>
					<ComposerInput placeholder="Type a message…" />
					<div class="row">
						<ComposerSubmit />
					</div>
				</Composer>
			</div>
		{/snippet}
	</ChatPanel>
</div>

<style>
	.chat {
		height: 100%;
	}

	.head {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 12px 16px;
		font-size: 13px;
		font-weight: 600;
	}

	.dot {
		width: 6px;
		height: 6px;
		border-radius: 999px;
		background: var(--g-green);
	}

	.turns {
		display: flex;
		flex-direction: column;
		gap: 18px;
		padding: 16px;
	}

	.foot {
		padding: 10px;
	}

	/* The thinking sweep and pulse loop forever: the pause switch holds them. */
	:global(html[data-motion="paused"]) .turns :global(.ft-thinking-shimmer),
	:global(html[data-motion="paused"]) .turns :global(.ft-thinking-dot-live::after) {
		animation-play-state: paused !important;
	}

	.row {
		display: flex;
		justify-content: flex-end;
		margin-top: 6px;
	}
</style>
