<script lang="ts">
	import { contrastRatio, parseColor, toHex, wcagLevels } from '@concat/core';
	import ColorField from '#lib/components/ColorField.svelte';

	let fg = $state('#525252');
	let bg = $state('#ffffff');

	const result = $derived.by(() => {
		try {
			const f = parseColor(fg);
			const b = parseColor(bg);
			const ratio = contrastRatio(f, b);
			return { ratio, levels: wcagLevels(ratio), fg: toHex(f), bg: toHex(b, false), error: '' };
		} catch (e) {
			return { error: (e as Error).message };
		}
	});

	const checks = $derived(
		'levels' in result && result.levels
			? [
					{ what: 'Body text', level: 'AA', pass: result.levels.normalAA, need: '4.5' },
					{ what: 'Body text', level: 'AAA', pass: result.levels.normalAAA, need: '7' },
					{ what: 'Large text', level: 'AA', pass: result.levels.largeAA, need: '3' },
					{ what: 'Large text', level: 'AAA', pass: result.levels.largeAAA, need: '4.5' },
					{ what: 'Icons, borders', level: 'AA', pass: result.levels.uiAA, need: '3' }
				]
			: []
	);

	const swap = () => ([fg, bg] = [bg, fg]);
	const shown = (r: number) => (Math.floor(r * 100) / 100).toFixed(2);
</script>

<div class="card">
	<div class="card-body inputs">
		<ColorField id="ct-fg" label="Text" bind:value={fg} />
		<button type="button" class="btn quiet swap" onclick={swap} aria-label="Swap text and background">
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5.5h10M10.5 3 13 5.5 10.5 8M13 10.5H3M5.5 8 3 10.5 5.5 13" /></svg>
		</button>
		<ColorField id="ct-bg" label="Background" bind:value={bg} />
	</div>
</div>

{#if 'ratio' in result && result.ratio !== undefined}
	<div class="result">
		<div class="sample" style:color={result.fg} style:background={result.bg}>
			<p class="big">Large text, 24px</p>
			<p>Body text at 16px reads like this. The quick brown fox jumps over the lazy dog.</p>
			<p class="small">Small print at 13px.</p>
			<span class="ui" style:border-color={result.fg}>Button outline</span>
		</div>

		<section class="card score">
			<div class="ratio">
				<span class="num">{shown(result.ratio)}</span><span class="to">: 1</span>
			</div>
			<ul>
				{#each checks as { what, level, pass, need } (what + level)}
					<li>
						<span class="what">{what} <span class="lvl">{level}</span></span>
						<span class="need">≥ {need}</span>
						<span class="badge" class:pass>{pass ? 'Pass' : 'Fail'}</span>
					</li>
				{/each}
			</ul>
		</section>
	</div>
{:else if result.error}
	<p class="notice is-error" role="alert">{result.error}</p>
{/if}

<div class="notes">
	<p>
		The ratio is WCAG 2’s: relative luminance of the lighter color plus 0.05, over the darker plus 0.05, from 1:1 to 21:1.
		“Large” means at least 24px, or 18.66px in bold. The ratio is truncated rather than rounded, so 4.499 shows as 4.49
		and fails AA, the way an audit would count it.
	</p>
	<p>
		A text color with transparency is blended over the background first. WCAG 2’s formula is known to overrate some
		dark-on-dark and orange-on-white pairs and underrate light text on mid-tone backgrounds; it is still the one
		accessibility laws refer to.
	</p>
</div>

<style>
	.inputs {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		align-items: end;
		gap: 12px;
	}
	.swap {
		height: 42px;
	}
	.result {
		display: grid;
		grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
		gap: 20px;
		margin-top: 24px;
	}
	.sample {
		padding: 32px;
		border-radius: var(--radius-lg);
		box-shadow: inset 0 0 0 1px var(--line);
	}
	.sample p {
		margin: 0 0 14px;
		font-size: 16px;
		line-height: 1.6;
	}
	.sample .big {
		font-size: 24px;
		font-weight: 600;
	}
	.sample .small {
		font-size: 13px;
	}
	.ui {
		display: inline-block;
		margin-top: 6px;
		padding: 8px 14px;
		border: 2px solid;
		border-radius: var(--radius-sm);
		font-size: 14px;
		font-weight: 600;
	}
	.ratio {
		padding: 24px 24px 12px;
	}
	.num {
		font-family: var(--font-display);
		font-size: 56px;
		line-height: 1;
	}
	.to {
		font-size: 22px;
		color: var(--muted);
	}
	ul {
		margin: 0;
		padding: 0 0 8px;
		list-style: none;
	}
	li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto 56px;
		align-items: center;
		gap: 12px;
		padding: 10px 24px;
		font-size: 14.5px;
	}
	li + li {
		border-top: 1px solid var(--line);
	}
	.lvl,
	.need {
		color: var(--faint);
		font-size: 13px;
	}
	.badge {
		padding: 3px 0;
		border-radius: 999px;
		text-align: center;
		font-size: 12.5px;
		font-weight: 600;
		background: var(--danger-soft);
		color: var(--danger);
	}
	.badge.pass {
		background: var(--t-crypto);
		color: var(--i-crypto);
	}
	@media (max-width: 900px) {
		.result {
			grid-template-columns: 1fr;
		}
	}
	@media (max-width: 640px) {
		.inputs {
			grid-template-columns: 1fr;
		}
		.swap {
			justify-self: start;
		}
	}
</style>
