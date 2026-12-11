<script lang="ts">
	import { fromMorseCode, toMorse } from '@concat/core';
	import TextConverter, { type Direction } from '#lib/components/TextConverter.svelte';

	let mode = $state<Direction>('encode');
	const convert = (m: Direction, input: string) => (m === 'encode' ? toMorse(input) : fromMorseCode(input));
</script>

<TextConverter
	id="morse"
	bind:mode
	directions={{ encode: 'Text to Morse', decode: 'Morse to text' }}
	labels={{ encode: ['Text', 'Morse'], decode: ['Morse', 'Text'] }}
	placeholders={{ encode: 'SOS', decode: '... --- ...' }}
	{convert}
>
	{#snippet footer()}
		<p>
			Letters are separated by a space and words by <code>/</code>. When decoding, words can also be split with
			<code>|</code> or three spaces, and the typographic dots and dashes <code>·</code> <code>−</code> are accepted.
			Covered: A–Z, 0–9 and common punctuation. Morse has no lower case, so decoded text comes back in capitals.
		</p>
	{/snippet}
</TextConverter>
