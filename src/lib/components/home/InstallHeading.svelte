<script lang="ts">
	import Logo from "$lib/components/Logo.svelte";
</script>

<div class="sunrise" data-scroll="horizon">
	<div class="sky" aria-hidden="true" data-decorative>
		<div class="light"></div>
		<div class="orbit"></div>
		<div class="mark"><Logo size={64} /></div>
	</div>
	<h2 id="home-install">Install <em>FancyUI</em></h2>
</div>

<style>
	.sunrise {
		--p: clamp(0, (var(--enter, 1) - 0.3) / 0.7, 1);
		--rise: calc(1 - var(--p) * var(--p) * (3 - 2 * var(--p)));
		position: relative;
		isolation: isolate;
		padding-top: clamp(124px, 13vw, 188px);
	}
	.sky {
		position: absolute;
		left: 50%;
		top: 0;
		width: min(112vw, 1760px);
		height: clamp(148px, 18vw, 252px);
		transform: translateX(-50%);
		pointer-events: none;
		filter: var(--palette-filter);
		z-index: -1;
	}
	.light,
	.orbit {
		position: absolute;
		inset: 0;
	}
	.light {
		background:
			radial-gradient(
				closest-side at 50% 50%,
				#ead2ffc9,
				#9259ff47 21%,
				#5738dd17 55%,
				transparent
			),
			radial-gradient(closest-side at 32% 53%, #ea46bf40, transparent),
			radial-gradient(closest-side at 68% 53%, #59baff4a, transparent);
		transform: scaleX(calc(1 - 0.88 * var(--rise))) scaleY(calc(1 - 0.66 * var(--rise)));
	}
	.orbit {
		overflow: hidden;
		transform: scaleX(calc(1 - 0.84 * var(--rise)));
		mask-image: linear-gradient(90deg, transparent, black 35% 65%, transparent);
	}
	.orbit::before {
		content: "";
		position: absolute;
		inset: 50% -6% auto;
		height: 240%;
		border-radius: 50%;
		background: radial-gradient(ellipse 42% 14% at 50% 0, #3c2562aa, transparent), var(--fx-canvas);
		box-shadow:
			inset 0 1px 0 #f7eaff,
			inset 0 4px 16px #926dff44,
			0 -2px 6px #b579ff99,
			0 -12px 32px #765aff4a;
	}
	.mark {
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%) rotate(calc(-90deg * var(--rise)))
			scale(calc(1 - 0.88 * var(--rise)));
	}
	.mark :global(svg) {
		width: clamp(48px, 5vw, 64px);
		height: auto;
	}
	h2 {
		text-align: center;
		font-size: clamp(38px, 4.7vw, 68px);
		font-weight: 490;
		letter-spacing: -0.052em;
		line-height: 1.15;
		transform: translateY(calc(36px * var(--rise)));
		opacity: calc(1 - 0.46 * var(--rise));
	}
	em {
		padding-right: 0.12em;
		background: var(--spectrum);
		color: transparent;
		background-clip: text;
		filter: var(--palette-filter);
		font: italic 1.12em/0.85 var(--fx-font-serif);
		letter-spacing: -0.03em;
	}
</style>
