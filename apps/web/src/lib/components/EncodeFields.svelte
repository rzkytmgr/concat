<script lang="ts">
	import Dropdown from './Dropdown.svelte';
	import type { EncodeOptions } from '#lib/image/types.js';
	import type { OutChoice } from '#lib/image/pipeline.js';

	let {
		choice = $bindable(),
		options = $bindable(),
		allowSame = false,
		idPrefix = 'enc'
	}: { choice: OutChoice; options: EncodeOptions; allowSame?: boolean; idPrefix?: string } = $props();

	const formats: { value: OutChoice; label: string }[] = $derived([
		...(allowSame ? [{ value: 'same' as const, label: 'Same as original' }] : []),
		{ value: 'jpeg', label: 'JPEG' },
		{ value: 'webp', label: 'WebP' },
		{ value: 'avif', label: 'AVIF' },
		{ value: 'png', label: 'PNG (lossless)' }
	]);

	const showQuality = $derived(choice !== 'png' && !((choice === 'webp' || choice === 'avif') && options.lossless));
	const canLossless = $derived(choice === 'webp' || choice === 'avif');
	const isAvif = $derived(choice === 'avif');

	$effect(() => {
		if (choice === 'avif' && options.effort < 4) options.effort = 6;
		if (choice === 'png' && options.effort > 6) options.effort = 2;
	});
</script>

<div class="field">
	<label class="field-label" for="{idPrefix}-fmt">Save as</label>
	<Dropdown id="{idPrefix}-fmt" variant="field" label="Save as" bind:value={choice} options={formats} />
</div>

{#if canLossless}
	<label class="switch"><input type="checkbox" bind:checked={options.lossless} /> Lossless (every pixel kept exactly)</label>
{/if}

{#if showQuality}
	<div class="field">
		<label class="field-label" for="{idPrefix}-q">Quality <output>{options.quality}</output></label>
		<input id="{idPrefix}-q" type="range" min="1" max="100" bind:value={options.quality} />
		<span class="field-help">
			{options.quality >= 90 ? 'Hard to tell from the original, larger files.' : options.quality >= 70 ? 'A good balance for photos.' : options.quality >= 45 ? 'Small files; artefacts show on close look.' : 'Very small, visibly degraded.'}
		</span>
	</div>
{/if}

{#if choice === 'jpeg' || choice === 'same'}
	<label class="switch"><input type="checkbox" bind:checked={options.fullChroma} /> Full colour resolution (4:4:4, for text and sharp edges)</label>
{/if}

{#if choice === 'png'}
	<div class="field">
		<label class="field-label" for="{idPrefix}-e">Optimisation effort <output>{options.effort}</output></label>
		<input id="{idPrefix}-e" type="range" min="0" max="6" bind:value={options.effort} />
		<span class="field-help">Higher tries more ways to pack the same pixels. Slower, never lossy.</span>
	</div>
{:else if isAvif}
	<div class="field">
		<label class="field-label" for="{idPrefix}-s">Encoder speed <output>{options.effort}</output></label>
		<input id="{idPrefix}-s" type="range" min="0" max="10" bind:value={options.effort} />
		<span class="field-help">Lower is slower and a little smaller. AVIF is slow at any speed for big photos.</span>
	</div>
{/if}

<style>
	output {
		margin-left: 6px;
		color: var(--text);
		font-variant-numeric: tabular-nums;
	}
	input[type='range'] {
		width: 100%;
		accent-color: var(--accent);
	}
</style>
