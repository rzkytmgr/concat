<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { slugify } from '@concat/core';
	import TextTransform from '#lib/components/TextTransform.svelte';

	let separator = $state('-');
	let lowercase = $state(true);
	let asciiOnly = $state(true);
	let perLine = $state(false);
	let maxLength = $state(0);

	const transform = (input: string) => {
		const one = (s: string) => slugify(s, { separator, lowercase, asciiOnly, maxLength: Number(maxLength) || 0 });
		return perLine ? input.split('\n').map(one).join('\n') : one(input);
	};
</script>

<TextTransform id="slug" name="Slugify" {transform} outputLabel="Slug" placeholder="e.g. 10 Tips for Crème Brûlée & More!" sample={'10 Tips for Crème Brûlée & More!\nStraße nach Øresund — 2026 edition'} okLabel="Slugified" saveName={(base) => `${base}.slugs.txt`}>
	{#snippet toolbar()}
		<span class="ws-field">
			Separator
			<Dropdown
				label="Separator"
				bind:value={separator}
				options={[
					{ value: '-', label: 'Hyphen', note: 'my-page-title' },
					{ value: '_', label: 'Underscore', note: 'my_page_title' },
					{ value: '.', label: 'Dot', note: 'my.page.title' },
					{ value: '', label: 'None', note: 'mypagetitle' }
				]}
			/>
		</span>
		<label class="ws-field">
			Max length
			<input id="slug-max" class="ws-input max" type="number" min="0" bind:value={maxLength} placeholder="No limit" />
		</label>
		<label class="switch"><input type="checkbox" bind:checked={lowercase} /> Lowercase</label>
		<label class="switch"><input type="checkbox" bind:checked={asciiOnly} /> ASCII only</label>
		<label class="switch"><input type="checkbox" bind:checked={perLine} /> One slug per line</label>
	{/snippet}
	{#snippet footer()}
		<p>
			Accents are removed (<code>é</code> → <code>e</code>), a few letters are spelled out (<code>ß</code> → <code>ss</code>,
			<code>ø</code> → <code>o</code>) and <code>&amp;</code> becomes “and”. With ASCII only off, letters from other scripts
			are kept as they are. A max length cuts at the last separator so words aren't chopped in half.
		</p>
	{/snippet}
</TextTransform>

<style>
	.max {
		width: 96px;
	}
</style>
