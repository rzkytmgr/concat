<script lang="ts">
	import {
		base32Decode,
		base32Encode,
		base58CheckDecode,
		base58CheckEncode,
		base58Decode,
		base58Encode,
		bytesToHex,
		hexToBytes,
		utf8Encode,
		type Base32Variant
	} from '@concat/core';
	import TextTransform from '#lib/components/TextTransform.svelte';
	import Dropdown from '#lib/components/Dropdown.svelte';
	import Segmented from '#lib/components/Segmented.svelte';

	type Scheme = Base32Variant | 'b58' | 'b58check';
	let scheme = $state<Scheme>('rfc4648');
	let direction = $state<'encode' | 'decode'>('encode');
	let bytesAs = $state<'text' | 'hex'>('text');
	let pad = $state(true);

	const isB32 = $derived(scheme !== 'b58' && scheme !== 'b58check');

	const strict = new TextDecoder('utf-8', { fatal: true });

	const transform = (input: string) => {
		if (direction === 'encode') {
			const bytes = bytesAs === 'hex' ? hexToBytes(input) : utf8Encode(input);
			if (scheme === 'b58') return base58Encode(bytes);
			if (scheme === 'b58check') return base58CheckEncode(bytes);
			return base32Encode(bytes, scheme, pad);
		}
		let bytes: Uint8Array;
		if (scheme === 'b58check') {
			const r = base58CheckDecode(input.trim());
			if (!r.valid) throw new Error('The checksum doesn’t match: the text was mistyped or isn’t Base58Check.');
			bytes = r.payload;
		} else if (scheme === 'b58') bytes = base58Decode(input.trim());
		else bytes = base32Decode(input, scheme);
		if (bytesAs === 'hex') return bytesToHex(bytes);
		try {
			return strict.decode(bytes);
		} catch {
			throw new Error('The decoded bytes aren’t valid UTF-8 text. Switch the output to hex to see them.');
		}
	};
</script>

<TextTransform
	id="b32"
	{transform}
	inputLabel={direction === 'encode' ? (bytesAs === 'hex' ? 'Hex bytes' : 'Text') : 'Encoded'}
	outputLabel={direction === 'encode' ? 'Encoded' : bytesAs === 'hex' ? 'Hex bytes' : 'Text'}
	monoOutput
	placeholder={direction === 'encode' ? (bytesAs === 'hex' ? '48 65 6c 6c 6f' : 'Hello') : scheme.startsWith('b58') ? '9Ajdvzr' : 'JBSWY3DP'}
>
	{#snippet options()}
		<div class="fields">
			<div class="field">
				<label class="field-label" for="b32-scheme">Encoding</label>
				<Dropdown
					id="b32-scheme"
					label="Encoding"
					variant="field"
					bind:value={scheme}
					options={[
						{ value: 'rfc4648', label: 'Base32', note: 'RFC 4648, A–Z 2–7' },
						{ value: 'hex', label: 'Base32hex', note: '0–9 A–V, sorts like the bytes' },
						{ value: 'crockford', label: 'Crockford Base32', note: 'No I, L, O, U' },
						{ value: 'b58', label: 'Base58', note: 'Bitcoin alphabet' },
						{ value: 'b58check', label: 'Base58Check', note: 'With a 4-byte checksum' }
					]}
				/>
			</div>
			<div class="field">
				<span class="field-label">Direction</span>
				<Segmented
					label="Direction"
					bind:value={direction}
					options={[
						{ value: 'encode', label: 'Encode' },
						{ value: 'decode', label: 'Decode' }
					]}
				/>
			</div>
			<div class="field">
				<span class="field-label">{direction === 'encode' ? 'Input is' : 'Show result as'}</span>
				<Segmented
					label={direction === 'encode' ? 'Input is' : 'Show result as'}
					bind:value={bytesAs}
					options={[
						{ value: 'text', label: 'Text' },
						{ value: 'hex', label: 'Hex' }
					]}
				/>
			</div>
			{#if isB32 && scheme !== 'crockford' && direction === 'encode'}
				<label class="switch pad"><input type="checkbox" bind:checked={pad} /> Pad with =</label>
			{/if}
		</div>
	{/snippet}
	{#snippet footer()}
		<p>
			Base32 uses 32 symbols, so each one carries 5 bits and the output is 60% longer than the input. It survives case
			changes and avoids confusable symbols, which is why TOTP secrets for authenticator apps are Base32. Decoding ignores
			spaces, hyphens, missing padding and lowercase. Crockford’s variant also reads <code>O</code> as zero and
			<code>I</code>/<code>L</code> as one.
		</p>
		<p>
			Base58 leaves out <code>0</code>, <code>O</code>, <code>I</code> and <code>l</code> so it can be read aloud and copied
			by hand, and each leading zero byte becomes a <code>1</code>. Base58Check appends the first four bytes of a double
			SHA-256, which is how Bitcoin addresses catch typos; a wrong character makes decoding fail here instead of giving
			different bytes.
		</p>
	{/snippet}
</TextTransform>

<style>
	.fields {
		align-items: flex-end;
	}
	.pad {
		padding-bottom: 8px;
	}
</style>
