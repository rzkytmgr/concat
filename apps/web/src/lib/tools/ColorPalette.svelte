<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { colorScale, contrastRatio, harmonies, harmony, oklchToRgbInGamut, parseColor, toHex, type Harmony } from '@concat/core';
	import ColorField from '#lib/components/ColorField.svelte';
	import OutputCard from '#lib/components/OutputCard.svelte';
	import Segmented from '#lib/components/Segmented.svelte';

	let base = $state('#1e90ff');
	let name = $state('brand');
	let kind = $state<Harmony>('complementary');
	let format = $state<'css' | 'tailwind' | 'json'>('css');
	let copied = $state('');

	const parsed = $derived.by(() => {
		try {
			return parseColor(base);
		} catch {
			return null;
		}
	});
	const scale = $derived(parsed ? colorScale(parsed) : []);
	const partners = $derived(parsed ? harmony(parsed, kind) : []);
	const slug = $derived(name.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '') || 'color');

	const output = $derived.by(() => {
		if (!scale.length) return '';
		if (format === 'json') return JSON.stringify({ [slug]: Object.fromEntries(scale.map((s) => [s.step, s.hex])) }, null, 2);
		const vars = scale.map((s) => `  --${format === 'tailwind' ? 'color-' : ''}${slug}-${s.step}: ${s.hex};`).join('\n');
		return format === 'tailwind' ? `@theme {\n${vars}\n}` : `:root {\n${vars}\n}`;
	});

	const ink = (hex: string) => (contrastRatio(parseColor(hex), parseColor('#fff')) >= 4.5 ? '#fff' : '#111');

	function random() {
		base = toHex(oklchToRgbInGamut({ l: 0.62, c: 0.16, h: Math.random() * 360 }));
	}

	async function copy(hex: string) {
		try {
			await navigator.clipboard.writeText(hex);
			copied = hex;
			setTimeout(() => copied === hex && (copied = ''), 1200);
		} catch {
		}
	}
</script>

<div class="opts">
		<div class="fields">
			<div class="field grow"><ColorField id="pal-base" label="Base color" bind:value={base} /></div>
			<div class="field">
				<label class="field-label" for="pal-name">Name</label>
				<input id="pal-name" class="input" bind:value={name} spellcheck="false" />
			</div>
			<button type="button" class="btn quiet rnd" onclick={random}>Random</button>
		</div>
		{#if !parsed}<p class="err" role="alert">That isn’t a color this tool can read. Try a hex value like #1e90ff.</p>{/if}
</div>

{#if scale.length}
	<section class="card" aria-labelledby="pal-scale">
		<div class="card-head">
			<h2 class="card-title" id="pal-scale">Scale</h2>
			<span class="hint">Click a swatch to copy it</span>
		</div>
		<div class="scale">
			{#each scale as s (s.step)}
				<button type="button" class="sw" style:background={s.hex} style:color={ink(s.hex)} onclick={() => copy(s.hex)}>
					<span class="step">{s.step}</span>
					<span class="hex">{copied === s.hex ? 'Copied' : s.hex}</span>
				</button>
			{/each}
		</div>
	</section>

	<section class="card harm" aria-labelledby="pal-harm">
		<div class="card-head">
			<h2 class="card-title" id="pal-harm">Harmony</h2>
			<div class="card-actions">
				<Dropdown label="Harmony" bind:value={kind} options={Object.entries(harmonies).map(([k, h]) => ({ value: k as typeof kind, label: h.name }))} />
			</div>
		</div>
		<div class="row">
			{#each partners as hex, i (i)}
				<button type="button" class="sw tall" style:background={hex} style:color={ink(hex)} onclick={() => copy(hex)}>
					<span class="hex">{copied === hex ? 'Copied' : hex}</span>
				</button>
			{/each}
		</div>
	</section>

	<div class="export">
		<OutputCard id="pal-out" lang={format === 'json' ? 'json' : 'css'} title="Export" value={output} rows={12}>
			{#snippet actions()}
				<Segmented
					label="Export format"
					size="sm"
					bind:value={format}
					options={[
						{ value: 'css', label: 'CSS' },
						{ value: 'tailwind', label: 'Tailwind v4' },
						{ value: 'json', label: 'JSON' }
					]}
				/>
			{/snippet}
		</OutputCard>
	</div>
{/if}

<div class="notes">
	<p>
		The scale is built in OKLCH. Each step has a fixed lightness, from very light at 50 to very dark at 950, and keeps
		your color’s hue. Chroma eases off toward both ends, because a fully saturated near-white or near-black can’t be shown
		on screen anyway. Your exact base color isn’t forced into a step; check which step is closest, usually 500 or 600.
	</p>
	<p>
		Harmonies rotate the hue in OKLCH too, so the partner colors keep the same lightness and saturation as the base
		instead of jumping in brightness the way an HSL color wheel does.
	</p>
</div>

<style>
	.opts {
		margin-bottom: 20px;
	}
	.fields {
		align-items: flex-end;
	}
	.rnd {
		height: 42px;
	}
	.err {
		margin: 10px 0 0;
		font-size: 14px;
		color: var(--danger);
	}
	h2 {
		margin: 0;
	}
	.scale {
		display: grid;
		grid-template-columns: repeat(11, minmax(0, 1fr));
		gap: 6px;
		padding: 16px;
	}
	.sw {
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 2px;
		min-height: 108px;
		padding: 10px;
		border: 0;
		border-radius: var(--radius-sm);
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	.sw:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.step {
		font-size: 13px;
		font-weight: 600;
	}
	.hex {
		font-family: var(--font-mono);
		font-size: 11.5px;
		opacity: 0.9;
	}
	.harm {
		margin-top: 24px;
	}
	.row {
		display: flex;
		gap: 6px;
		padding: 16px;
	}
	.tall {
		flex: 1;
		min-height: 96px;
	}
	.export {
		margin-top: 24px;
	}
	@media (max-width: 900px) {
		.scale {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}
</style>
