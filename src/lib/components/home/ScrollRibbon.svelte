<script lang="ts">
	let { progress }: { progress: number } = $props();
	const uid = $props.id();

	// The same four-point glint travels through every strand. Both the vertical
	// spread and the twist depend on distance from that shared crossing.
	const phase = $derived((progress - 0.5) * 5);
	const focus = $derived(0.5 + 0.39 * Math.sin(phase * 0.64));
	const axis = $derived(100 + 24 * Math.sin(phase));

	function strand(index: number) {
		const dust = index >= 36;
		const angle = dust ? index * 2.4 : (index / 35 - 0.5) * 3.4;
		const spread = dust ? 76 : 52;
		const step = 60;
		let path = "";
		let last = 0;
		for (let x = -step; x <= 1200 + step; x += step) {
			const d = x / 1200 - focus;
			const twist = Math.sin(d * 6 + angle + phase * 0.72);
			const y =
				100 +
				24 * Math.sin(d * 9 + phase) +
				Math.sin(d * 7.5) * (twist * spread + 15 * Math.cos(angle));
			// A uniform quadratic spline gives a continuous tangent at every join.
			if (x === -step) path = `M${x},${y.toFixed(1)}`;
			else path += `Q${x - step},${last.toFixed(1)} ${x - step / 2},${((last + y) / 2).toFixed(1)}`;
			last = y;
		}
		return path;
	}
</script>

<div class="ribbon" data-scroll="ribbon" data-decorative aria-hidden="true">
	<svg viewBox="0 0 1200 200" preserveAspectRatio="none" fill="none">
		<defs>
			<linearGradient id="{uid}-silk" gradientUnits="userSpaceOnUse" x1="0" x2="1200">
				<stop stop-color="#ff519b" stop-opacity="0" />
				<stop offset=".18" stop-color="#ff6bc4" />
				<stop offset=".4" stop-color="#b35afa" />
				<stop offset=".6" stop-color="#8455ff" />
				<stop offset=".84" stop-color="#4bc5ff" />
				<stop offset="1" stop-color="#48daff" stop-opacity="0" />
			</linearGradient>
		</defs>
		<g stroke="url(#{uid}-silk)" stroke-linecap="round">
			{#each Array(48) as _, i}
				<path
					d={strand(i)}
					stroke-width={i >= 36 ? 1.4 : 0.8}
					stroke-dasharray={i >= 36 ? "0.1 " + (9 + (i % 7)) : i % 3 === 0 ? "0.1 3" : undefined}
					stroke-dashoffset={i >= 36 ? i * phase : undefined}
					opacity={i >= 36 ? 0.52 : i % 5 === 0 ? 0.78 : 0.43}
					vector-effect="non-scaling-stroke"
				/>
			{/each}
		</g>
	</svg>
	<div class="axis" style:transform="translate({focus * 100}%, {axis / 2}%)">
		<div class="glint">
			<svg viewBox="0 0 32 32" fill="#fff">
				<path d="M16 0Q17 15 32 16Q17 17 16 32Q15 17 0 16Q15 15 16 0Z" />
			</svg>
		</div>
	</div>
</div>

<style>
	.ribbon {
		position: relative;
		left: 50%;
		transform: translateX(-50%);
		width: min(100vw, 1740px);
		height: clamp(122px, 16vw, 244px);
		margin-block: 20px;
		pointer-events: none;
		overflow: clip;
		filter: var(--palette-filter);
		background:
			radial-gradient(closest-side at 30% 50%, #bc39e514, transparent),
			radial-gradient(closest-side at 70% 50%, #443fff1c, transparent);
	}
	.ribbon > svg {
		display: block;
		width: 100%;
		height: 100%;
	}
	.axis {
		position: absolute;
		inset: 0;
	}
	.glint {
		position: absolute;
		transform: translate(-50%, -50%);
		width: clamp(17px, 2vw, 32px);
	}
	.glint svg {
		width: 100%;
		filter: drop-shadow(0 0 5px #f3bbff) drop-shadow(0 0 14px #9b64ff);
	}
	.glint::before {
		content: "";
		position: absolute;
		inset: -260% -560%;
		background: radial-gradient(closest-side, #efdfff99, #9955ff45 20%, #7a55ff14 52%, transparent);
	}
</style>
