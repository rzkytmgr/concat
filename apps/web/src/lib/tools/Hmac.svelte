<script lang="ts">
	import { base64ToBytes, hexToBytes, hmac, shaAlgorithms, utf8Encode, type ShaAlgorithm } from '@concat/core';
	import DigestTool from '#lib/components/DigestTool.svelte';
	import Dropdown from '#lib/components/Dropdown.svelte';

	type KeyFormat = 'text' | 'hex' | 'base64';

	let key = $state('');
	let keyFormat = $state<KeyFormat>('text');
	let showKey = $state(false);

	const notes: Record<string, string> = {
		'SHA-1': 'Still safe inside HMAC, but only use it where something old requires it.',
		'SHA-256': 'What most webhooks and JWT HS256 use.',
		'SHA-384': 'JWT HS384.',
		'SHA-512': 'JWT HS512.'
	};
	const algorithms = shaAlgorithms.map((name) => ({ name, note: notes[name] }));

	function keyBytes(): Uint8Array<ArrayBuffer> {
		if (!key) throw new Error('Enter a key to see the MAC.');
		try {
			if (keyFormat === 'hex') return hexToBytes(key);
			if (keyFormat === 'base64') return base64ToBytes(key);
		} catch (e) {
			throw new Error(`Key: ${(e as Error).message}`);
		}
		return utf8Encode(key);
	}

	const compute = $derived.by(() => {
		void key;
		void keyFormat;
		return (alg: string, bytes: Uint8Array<ArrayBuffer>) => hmac(alg as ShaAlgorithm, keyBytes(), bytes);
	});
</script>

<DigestTool id="hmac" {algorithms} initial="SHA-256" {compute} inputLabel="Message" outputLabel="MAC" waiting={key ? '' : 'Enter a secret key above to see the MAC.'}>
	{#snippet before()}
		<div class="fields keyrow">
			<div class="field grow">
				<label class="field-label" for="hmac-key">Secret key</label>
				<div class="key">
					<input
						id="hmac-key"
						class="input"
						class:is-data={keyFormat !== 'text' || !showKey}
						type={showKey ? 'text' : 'password'}
						bind:value={key}
						autocomplete="off"
						spellcheck="false"
						placeholder={keyFormat === 'text' ? 'The shared secret' : `Key as ${keyFormat === 'hex' ? 'hex' : 'Base64'}`}
					/>
					<button type="button" class="btn quiet" onclick={() => (showKey = !showKey)} aria-pressed={showKey}>
						{showKey ? 'Hide' : 'Show'}
					</button>
				</div>
			</div>
			<div class="field">
				<span class="field-label">Key is</span>
				<Dropdown
					label="Key format"
					align="start"
					bind:value={keyFormat}
					options={[
						{ value: 'text', label: 'Text', note: 'Encoded as UTF-8' },
						{ value: 'hex', label: 'Hex' },
						{ value: 'base64', label: 'Base64' }
					]}
				/>
			</div>
		</div>
	{/snippet}
	{#snippet footer()}
		<p>
			To check a webhook signature, paste the raw request body as the message, exactly as received, and compare against
			the header value. Most providers send hex; some (Shopify, for one) send Base64, so switch the output format to
			match.
		</p>
	{/snippet}
</DigestTool>

<style>
	.keyrow {
		align-items: flex-end;
		margin-bottom: 18px;
	}
	.key {
		display: flex;
		gap: 8px;
	}
	.key .btn {
		height: 40px;
	}
</style>
