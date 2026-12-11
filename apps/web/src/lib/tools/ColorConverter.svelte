<script lang="ts">
	import {
		parseColor,
		toCmykString,
		toHex,
		toHslString,
		toHwbString,
		toOklchString,
		toRgbString
	} from '@concat/core';
	import ColorField from '#lib/components/ColorField.svelte';
	import ValueList from '#lib/components/ValueList.svelte';

	let input = $state('#1e90ff');

	const result = $derived.by(() => {
		try {
			return { color: parseColor(input), error: '' };
		} catch (e) {
			return { color: null, error: (e as Error).message };
		}
	});

	const rows = $derived.by(() => {
		const c = result.color;
		if (!c) return [];
		return [
			{ name: 'HEX', note: c.alpha < 1 ? 'With alpha' : '', value: toHex(c) },
			{ name: 'RGB', value: toRgbString(c) },
			{ name: 'HSL', value: toHslString(c) },
			{ name: 'HWB', value: toHwbString(c) },
			{ name: 'OKLCH', note: 'Perceptual', value: toOklchString(c) },
			{ name: 'CMYK', note: 'Rough, no print profile', value: toCmykString(c) }
		];
	});
	const swatch = $derived(result.color ? toHex(result.color) : 'transparent');
</script>

<div class="top">
	<div class="card">
		<div class="card-body">
			<ColorField id="conv-in" label="Color" bind:value={input} />
			{#if result.error}<p class="err" role="alert">{result.error}</p>{/if}
		</div>
	</div>
	<div class="swatch" style:--c={swatch} aria-hidden="true"></div>
</div>

<section class="card" aria-label="Conversions">
	<ValueList {rows} empty="Enter a color above" />
</section>

<div class="notes">
	<p>
		Accepts hex with 3, 4, 6 or 8 digits and the CSS functions <code>rgb()</code>, <code>hsl()</code>, <code>hwb()</code>,
		<code>oklch()</code> and <code>oklab()</code>, in both the comma and the space-separated syntax. Values are rounded
		for display, so converting back can be off by one in the last digit.
	</p>
	<p>
		OKLCH is the one to reach for when adjusting a color: changing L by the same amount looks like the same change in
		brightness for any hue, which isn’t true of HSL. Colors outside sRGB (high chroma in OKLCH) are clipped to the
		nearest displayable value.
	</p>
</div>

<style>
	.top {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 160px;
		gap: 20px;
		margin-bottom: 24px;
	}
	.swatch {
		border-radius: var(--radius-lg);
		background:
			linear-gradient(var(--c), var(--c)),
			repeating-conic-gradient(var(--hover) 0 25%, var(--card) 0 50%) 0 0 / 16px 16px;
		box-shadow: inset 0 0 0 1px var(--line);
		min-height: 110px;
	}
	.err {
		margin: 10px 0 0;
		font-size: 14px;
		color: var(--danger);
	}
	@media (max-width: 640px) {
		.top {
			grid-template-columns: 1fr;
		}
		.swatch {
			min-height: 80px;
		}
	}
</style>
