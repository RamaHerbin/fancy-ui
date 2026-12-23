<!--
	SiteFooter — a line of light on the top edge (FooterEdge), then the brand and
	its install block beside three link columns. A page can hand it a closing
	figure as children: it stands between the links and the legal line.

	Two custom properties align it with the page: `--sf-gutter` (side padding)
	and `--sf-content` (widest content).
-->
<script lang="ts">
	import { onMount, type Snippet } from "svelte";
	import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
	import Logo from "$lib/components/Logo.svelte";
	import { createFrameworkState } from "$lib/stores/framework.svelte.js";
	import type { Framework } from "$lib/inspiration/types.js";
	import {
		CONTRIBUTING_URL,
		GITHUB_URL,
		LICENSE_URL,
		PACKAGE_NAME,
		REACT_PACKAGE_NAME,
		REACT_PACKAGE_URL,
		VUE_PACKAGE_NAME,
		VUE_PACKAGE_PUBLISHED,
		VUE_PACKAGE_URL,
	} from "$lib/site.js";
	import FooterEdge from "./FooterEdge.svelte";
	import FrameworkSwitch from "./FrameworkSwitch.svelte";
	import RimLight from "./materials/RimLight.svelte";

	interface Props {
		class?: string;
		children?: Snippet;
	}

	let { class: className = "", children }: Props = $props();

	const year = new Date().getFullYear();

	type Link = { label: string; href: string; external?: boolean };
	const COLUMNS: { title: string; links: Link[] }[] = [
		{
			title: "Docs",
			links: [
				{ label: "Getting Started", href: "/docs/getting-started/introduction" },
				{ label: "Components", href: "/docs/components" },
				{ label: "Inspiration", href: "/inspiration" },
				{ label: "Theming", href: "/docs/getting-started/theming" },
				{ label: "Installation", href: "/docs/getting-started/installation" },
			],
		},
		{
			title: "Resources",
			links: [
				{ label: "Theme Generator", href: "/docs/getting-started/theme-generator" },
				{ label: "React package", href: REACT_PACKAGE_URL, external: true },
				{ label: "Vue package", href: VUE_PACKAGE_URL, external: true },
				{ label: "llms.txt", href: "/llms.txt" },
				{ label: "Changelog", href: "/docs/getting-started/changelog" },
			],
		},
		{
			title: "Community",
			links: [
				{ label: "Contribute", href: CONTRIBUTING_URL, external: true },
				{ label: "Issues", href: `${GITHUB_URL}/issues`, external: true },
			],
		},
	];

	const INSTALL: { fw: Framework; line: string; note?: string }[] = [
		{ fw: "svelte", line: `pnpm add ${PACKAGE_NAME}` },
		{ fw: "react", line: `pnpm add ${REACT_PACKAGE_NAME}` },
		VUE_PACKAGE_PUBLISHED
			? { fw: "vue", line: `pnpm add ${VUE_PACKAGE_NAME}` }
			: { fw: "vue", line: VUE_PACKAGE_NAME, note: "coming to npm" },
	];

	const store = createFrameworkState();
	let mounted = $state(false);
	onMount(() => (mounted = true));
	const current = $derived<Framework>(mounted ? store.framework : "svelte");

	let lit = $state(false);
</script>

<footer class="sf {className}">
	<FooterEdge />

	<div class="top" class:closing={children}>
		<div class="lead">
			<a href="/" class="brand">
				<Logo size={26} data-brand-mark="" /> <span>FancyUI</span>
			</a>
			<p>UI inspiration and expressive components for Svelte, React, and Vue.</p>
		</div>

		<section class="setup" aria-labelledby="sf-install">
			<h2 id="sf-install" class="fx-mono">Install</h2>
			<div
				class="install"
				role="group"
				aria-label="Install commands"
				onpointerenter={() => (lit = true)}
				onpointerleave={() => (lit = false)}
				onfocusin={() => (lit = true)}
				onfocusout={() => (lit = false)}
			>
				<FrameworkSwitch showLogos label="Install for" class="switcher" />
				<ul class="lines fx-mono">
					{#each INSTALL as item (item.fw)}
						<li data-current={current === item.fw || undefined}>
							<span class="prompt" aria-hidden="true">$</span>
							<code>{item.line}</code>
							{#if item.note}<span class="note">{item.note}</span>{/if}
						</li>
					{/each}
				</ul>
				<RimLight tier="card" seed={4} active={lit} />
			</div>
		</section>

		<div class="cols">
			{#each COLUMNS as column (column.title)}
				<nav aria-label={column.title}>
					<h2 class="fx-mono">{column.title}</h2>
					<ul>
						{#each column.links as link (link.label)}
							<li>
								<a
									href={link.href}
									target={link.external ? "_blank" : undefined}
									rel={link.external ? "noopener noreferrer" : undefined}
									><span class="label">{link.label}</span>{#if link.external}<ArrowUpRight
											size={13}
											strokeWidth={1.8}
											aria-hidden="true"
										/>{/if}</a
								>
							</li>
						{/each}
					</ul>
				</nav>
			{/each}
		</div>
	</div>

	{@render children?.()}

	<div class="legal fx-mono">
		<span>© {year} FancyUI</span>
		<span class="legal-links">
			<a href={LICENSE_URL} target="_blank" rel="noopener noreferrer">MIT License</a>
			<a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">GitHub</a>
		</span>
	</div>
</footer>

<style>
	.sf {
		--sf-pad: max(var(--sf-gutter, 40px), (100% - var(--sf-content, 1360px)) / 2);
		position: relative;
		z-index: 0;
		margin-top: 96px;
	}

	.top {
		display: grid;
		grid-template-columns: minmax(0, 384px) minmax(0, 620px);
		grid-template-rows: auto 1fr;
		justify-content: space-between;
		gap: 28px 64px;
		padding: 50px var(--sf-pad) 52px;
	}

	/* The figure brings its own margin of empty canvas. */
	.closing {
		padding-bottom: 8px;
	}

	/* Text stays above the strip of light, and the brand mark under it. */
	.brand span,
	.lead p,
	.setup,
	.cols {
		position: relative;
		z-index: 2;
	}

	.brand {
		display: inline-flex;
		align-items: center;
		gap: 9px;
		margin-left: -2px;
		font-size: 21px;
		font-weight: 600;
		letter-spacing: -0.04em;
	}

	.lead p {
		margin-top: 14px;
		max-width: 300px;
		font-size: 14.5px;
		line-height: 1.5;
		letter-spacing: -0.01em;
		text-wrap: balance;
		color: var(--fx-ink-2, #a8a7a1);
	}

	.cols {
		grid-column: 2;
		grid-row: 1 / span 2;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 24px;
		padding-top: 7px;
	}

	h2 {
		font-size: 10.5px;
		font-weight: 500;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--fx-ink-3, #8f8e89);
	}

	/* The rows touch, so the pointer never falls between two links. */
	nav ul {
		margin-top: 10px;
	}

	nav a {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding-block: 6.5px;
		border-radius: 3px;
		font-size: 14.5px;
		line-height: 20px;
		letter-spacing: -0.012em;
		color: var(--fx-ink-2, #a8a7a1);
		transition: color 180ms var(--fx-ease, ease);
	}

	nav a:is(:hover, :focus-visible) {
		color: var(--fx-ink, #f2f1ec);
	}

	/* A thread of the edge light, drawn under the link in use. */
	.label {
		position: relative;
	}
	.label::after {
		content: "";
		position: absolute;
		inset: auto 0 -2px;
		height: 1px;
		background: linear-gradient(90deg, #ff9bd8, #b98cff 45%, #6fb2ff);
		box-shadow: 0 0 9px #a873ff99;
		filter: var(--palette-filter);
		transform: scaleX(0);
		transform-origin: 0 50%;
		opacity: 0;
		transition:
			transform 320ms var(--fx-ease, ease),
			opacity 320ms var(--fx-ease, ease);
	}
	nav a:is(:hover, :focus-visible) .label::after {
		transform: none;
		opacity: 1;
	}

	nav a :global(svg) {
		color: var(--fx-ink-4, #7d7c77);
		transition:
			color 180ms var(--fx-ease, ease),
			transform 280ms var(--fx-ease, ease);
	}
	nav a:is(:hover, :focus-visible) :global(svg) {
		color: inherit;
		transform: translate(2px, -2px);
	}

	.install {
		position: relative;
		margin-top: 12px;
		padding: 12px;
		border-radius: 18px;
		background: linear-gradient(165deg, #191821, var(--fx-card, #0f0f12) 74%);
		box-shadow:
			inset 0 1px 0 #ffffff14,
			inset 0 0 0 1px var(--fx-hairline, rgba(242, 241, 236, 0.1)),
			0 14px 44px #0003;
	}

	.install :global(.switcher) {
		display: flex;
	}
	.install :global(.switcher button) {
		flex: 1;
	}

	.lines {
		margin-top: 10px;
		font-size: 12.5px;
	}

	.lines li {
		display: flex;
		align-items: baseline;
		gap: 9px;
		padding: 5px 10px;
		border-radius: 8px;
		color: var(--fx-ink-3, #8f8e89);
		white-space: nowrap;
		transition:
			color 180ms var(--fx-ease, ease),
			background-color 180ms var(--fx-ease, ease);
	}

	.lines li[data-current] {
		color: var(--fx-ink, #f2f1ec);
		background: var(--fx-canvas, #09090b);
	}

	.prompt {
		color: var(--fx-ink-3, #8f8e89);
	}
	li[data-current] .prompt {
		color: #c2a1ff;
		filter: var(--palette-filter);
	}

	.note {
		font-size: 10.5px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--fx-ink-3, #8f8e89);
	}

	.legal {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 8px 16px;
		margin-inline: var(--sf-pad);
		padding-block: 18px 26px;
		font-size: 10.5px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--fx-ink-3, #8f8e89);
		border-top: 1px solid var(--fx-hairline, rgba(242, 241, 236, 0.1));
	}

	.legal-links {
		display: flex;
		gap: 22px;
	}

	.legal a {
		/* At least 24px tall, without moving the line. */
		margin-block: -6px;
		padding-block: 6px;
		transition: color 180ms var(--fx-ease, ease);
	}
	.legal a:hover {
		color: var(--fx-ink, #f2f1ec);
	}

	@media (max-width: 1000px) {
		.top {
			grid-template-columns: minmax(0, 1fr) minmax(0, 360px);
			grid-template-rows: auto;
			gap: 40px 32px;
		}
		.cols {
			grid-column: 1 / -1;
			grid-row: 2;
		}
	}

	@media (max-width: 700px) {
		.sf {
			--sf-pad: var(--sf-gutter, 16px);
			margin-top: 72px;
		}
		.top {
			grid-template-columns: minmax(0, 1fr);
			gap: 26px;
			padding-top: 38px;
		}
		.lead p {
			max-width: 320px;
		}
		.cols {
			grid-row: auto;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 26px 16px;
		}
		/* Two links: one row under the two full columns. */
		.cols > :last-child {
			grid-column: 1 / -1;
		}
		.cols > :last-child ul {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			column-gap: 16px;
		}
	}

	@media (pointer: coarse) {
		nav a {
			padding-block: 10px;
		}
		nav ul {
			margin-top: 6px;
		}
		.legal a {
			margin-block: -13px;
			padding-block: 13px;
		}
	}

	@media (forced-colors: active) {
		.label::after {
			background: LinkText;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.label::after,
		nav a :global(svg) {
			transition: none;
		}
		nav a:is(:hover, :focus-visible) :global(svg) {
			transform: none;
		}
	}
</style>
