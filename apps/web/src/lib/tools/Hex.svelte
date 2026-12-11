<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { bytesToHex, hexToBytes, utf8Decode, utf8Encode } from '@concat/core';
	import TextConverter, { type Direction } from '#lib/components/TextConverter.svelte';

	type Layout = 'plain' | 'spaced' | 'colon' | 'c-array';

	let mode = $state<Direction>('encode');
	let layout = $state<Layout>('spaced');
	let uppercase = $state(false);

	const layouts: Record<Layout, { label: string; separator: string; prefix: boolean }> = {
		plain: { label: 'No separator', separator: '', prefix: false },
		spaced: { label: 'Spaces', separator: ' ', prefix: false },
		colon: { label: 'Colons', separator: ':', prefix: false },
		'c-array': { label: '0x.., comma', separator: ', ', prefix: true }
	};

	const convert = (m: Direction, input: string) => {
		if (m === 'decode') return utf8Decode(hexToBytes(input));
		const { separator, prefix } = layouts[layout];
		return bytesToHex(utf8Encode(input), { separator, prefix, uppercase });
	};
</script>

<TextConverter
	id="hex"
	bind:mode
	directions={{ encode: 'Text to hex', decode: 'Hex to text' }}
	labels={{ encode: ['Text', 'Hex'], decode: ['Hex', 'Text'] }}
	placeholders={{ encode: 'Type or paste the text you want as hex', decode: 'Paste hex, e.g. 68 65 6c 6c 6f' }}
	{convert}
>
	{#snippet options()}
		{#if mode === 'encode'}
			<Dropdown
				label="Byte layout"
				align="start"
				bind:value={layout}
				options={Object.entries(layouts).map(([value, l]) => ({ value: value as typeof layout, label: l.label }))}
			/>
			<label class="switch"><input type="checkbox" bind:checked={uppercase} /> Uppercase</label>
		{/if}
	{/snippet}
	{#snippet footer()}
		<p>
			Each UTF-8 byte becomes two hex digits, so non-ASCII characters take more than one pair. When decoding, spaces,
			colons, dashes, commas and <code>0x</code> or <code>\x</code> prefixes are ignored, so dumps from most tools
			paste straight in.
		</p>
	{/snippet}
</TextConverter>

<style>
</style>
