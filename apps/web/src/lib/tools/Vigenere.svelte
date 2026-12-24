<script lang="ts">
	import { vigenere } from '@concat/core';
	import TextConverter, { type Direction } from '#lib/components/TextConverter.svelte';

	let mode = $state<Direction>('encode');
	let key = $state('');

	const convert = (m: Direction, input: string) => vigenere(input, key, m === 'decode');
</script>

<TextConverter
	id="vig"
	bind:mode
	directions={{ encode: 'Encrypt', decode: 'Decrypt' }}
	labels={{ encode: ['Plaintext', 'Ciphertext'], decode: ['Ciphertext', 'Plaintext'] }}
	placeholders={{ encode: 'Attack at dawn', decode: 'Paste the encrypted text' }}
	{convert}
>
	{#snippet options()}
		<label class="key">
			<span>Key</span>
			<input class="input" bind:value={key} spellcheck="false" autocomplete="off" placeholder="e.g. LEMON" />
		</label>
	{/snippet}
	{#snippet footer()}
		<p>
			Each letter of the key shifts one letter of the message (A = 0, B = 1 …), and the key repeats. Only A–Z are
			changed and only they use up the key, so spaces and punctuation stay where they were. Digits in the key are
			ignored.
		</p>
		<p>
			Vigenère was called unbreakable for about three centuries, but a short key repeats in patterns that frequency
			analysis finds quickly. Treat it as a puzzle, not protection.
		</p>
	{/snippet}
</TextConverter>

<style>
	.key {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 13px;
		color: var(--muted);
	}
	.key .input {
		width: 160px;
		height: 30px;
		font-size: 13px;
	}
</style>
