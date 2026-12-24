<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { base64ToBytes, bytesToBase64, bytesToHex, hexToBytes, utf8Decode, utf8Encode, xorBytes } from '@concat/core';
	import TextTransform from '#lib/components/TextTransform.svelte';

	type Fmt = 'text' | 'hex' | 'base64';

	let inFmt = $state<Fmt>('text');
	let key = $state('');
	let keyFmt = $state<Fmt>('text');
	let outFmt = $state<Fmt>('hex');

	function read(s: string, f: Fmt, what: string): Uint8Array<ArrayBuffer> {
		try {
			return f === 'hex' ? hexToBytes(s) : f === 'base64' ? base64ToBytes(s) : utf8Encode(s);
		} catch (e) {
			throw new Error(`${what}: ${(e as Error).message}`);
		}
	}

	const transform = (input: string) => {
		if (!key) throw new Error('Enter a key.');
		const out = xorBytes(read(input, inFmt, 'Input'), read(key, keyFmt, 'Key'));
		if (outFmt === 'hex') return bytesToHex(out, { separator: ' ' });
		if (outFmt === 'base64') return bytesToBase64(out);
		try {
			return utf8Decode(out);
		} catch {
			throw new Error('The result isn’t valid UTF-8 text. Show it as hex or Base64 instead.');
		}
	};

	const fmts: { value: Fmt; label: string }[] = [
		{ value: 'text', label: 'Text (UTF-8)' },
		{ value: 'hex', label: 'Hex' },
		{ value: 'base64', label: 'Base64' }
	];
</script>

<TextTransform id="xor" name="XOR cipher" {transform} placeholder="Text, or bytes as hex / Base64 (pick the input format above)" okLabel="XORed">
	{#snippet toolbar()}
		<span class="ws-field">
			Input is
			<Dropdown label="Input is" bind:value={inFmt} options={fmts} />
		</span>
		<label class="ws-field" for="xor-key">Key</label>
		<span class="key">
			<input id="xor-key" class="ws-input" class:text={keyFmt === 'text'} bind:value={key} spellcheck="false" autocomplete="off" placeholder="Repeats over the input" />
			<Dropdown label="Key format" bind:value={keyFmt} options={fmts} />
		</span>
		<span class="ws-field">
			Show result as
			<Dropdown label="Show result as" bind:value={outFmt} options={fmts} />
		</span>
	{/snippet}
	{#snippet footer()}
		<p>
			Each byte of the input is XORed with the next byte of the key, starting over when the key runs out. Running the
			result through again with the same key gives the original back, so to decrypt, set the input format to whatever
			you saved (usually hex) and the result to text.
		</p>
		<p>
			A repeating key is easy to recover from enough ciphertext. XOR is only secure as a one-time pad: a truly random key
			as long as the message, never reused.
		</p>
	{/snippet}
</TextTransform>

<style>
	.key {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-left: -14px;
	}
	.key input {
		width: 240px;
	}
	.key input.text {
		font-family: inherit;
	}
</style>
