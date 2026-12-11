<script lang="ts">
	import { base64ToBytes, bytesToBase64, utf8Decode, utf8Encode } from '@concat/core';
	import TextConverter, { type Direction } from '#lib/components/TextConverter.svelte';

	let mode = $state<Direction>('encode');
	let urlSafe = $state(false);

	const convert = (m: Direction, input: string) =>
		m === 'encode' ? bytesToBase64(utf8Encode(input), { urlSafe }) : utf8Decode(base64ToBytes(input));
</script>

<TextConverter
	id="b64"
	bind:mode
	directions={{ encode: 'Text to Base64', decode: 'Base64 to text' }}
	labels={{ encode: ['Text', 'Base64'], decode: ['Base64', 'Text'] }}
	placeholders={{ encode: 'Type or paste the text you want to encode', decode: 'Paste a Base64 string' }}
	{convert}
>
	{#snippet options()}
		{#if mode === 'encode'}
			<label class="switch"><input type="checkbox" bind:checked={urlSafe} /> URL-safe, no padding</label>
		{/if}
	{/snippet}
	{#snippet footer()}
		<p>
			Text is encoded as UTF-8 first. Decoding accepts both the standard and URL-safe alphabets, with or without
			<code>=</code> padding, and ignores line breaks.
		</p>
	{/snippet}
</TextConverter>
