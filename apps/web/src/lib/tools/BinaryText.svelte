<script lang="ts">
	import { binaryToText, textToBinary } from '@concat/core';
	import TextConverter, { type Direction } from '#lib/components/TextConverter.svelte';

	let mode = $state<Direction>('encode');
	let spaced = $state(true);

	const convert = (m: Direction, input: string) => (m === 'encode' ? textToBinary(input, spaced ? ' ' : '') : binaryToText(input));
</script>

<TextConverter
	id="bin"
	bind:mode
	directions={{ encode: 'Text to binary', decode: 'Binary to text' }}
	labels={{ encode: ['Text', 'Binary'], decode: ['Binary', 'Text'] }}
	placeholders={{ encode: 'Type the text you want in binary', decode: 'Paste bits, e.g. 01001000 01101001' }}
	{convert}
>
	{#snippet options()}
		{#if mode === 'encode'}
			<label class="switch"><input type="checkbox" bind:checked={spaced} /> Space between bytes</label>
		{/if}
	{/snippet}
	{#snippet footer()}
		<p>
			Text is turned into UTF-8 bytes and each byte is written as 8 bits, so <code>A</code> is one byte but
			<code>é</code> is two and most emoji are four. When decoding, separators are optional but the bits have to add up
			to whole bytes.
		</p>
	{/snippet}
</TextConverter>
