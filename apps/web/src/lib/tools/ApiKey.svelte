<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { apiKey, generateToken, nanoid, ulid, verifyApiKeyChecksum, type KeyEncoding } from '@concat/core';
	import CopyButton from '#lib/components/CopyButton.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import ValueList from '#lib/components/ValueList.svelte';

	let prefix = $state('sk_live_');
	let bits = $state<'128' | '192' | '256'>('192');
	let encoding = $state<KeyEncoding>('base62');
	let checksum = $state(true);
	let roll = $state(0);

	let keys = $state<string[]>([]);
	let error = $state('');
	let others = $state<{ name: string; note: string; value: string }[]>([]);

	$effect(() => {
		void roll;
		try {
			error = '';
			keys = Array.from({ length: 5 }, () => apiKey({ prefix, bits: Number(bits), encoding, checksum }));
		} catch (e) {
			keys = [];
			error = (e as Error).message;
		}
	});

	$effect(() => {
		void roll;
		others = [
			{ name: 'Secret, hex', note: '32 bytes', value: generateToken(32, 'hex') },
			{ name: 'Secret, Base64url', note: '32 bytes', value: generateToken(32, 'base64url') },
			{ name: 'JWT HS256 secret', note: '64 bytes, Base64url', value: generateToken(64, 'base64url') },
			{ name: 'ULID', note: 'Sorts by creation time', value: ulid() },
			{ name: 'Nano ID', note: '21 characters', value: nanoid() }
		];
	});

	let verify = $state('');
	const verified = $derived(verify.trim() ? verifyApiKeyChecksum(verify.trim()) : null);
</script>

<div class="opts">
		<div class="fields">
			<div class="field">
				<label class="field-label" for="key-prefix">Prefix</label>
				<input id="key-prefix" class="input is-data" bind:value={prefix} spellcheck="false" autocomplete="off" placeholder="none" />
			</div>
			<div class="field">
				<span class="field-label">Randomness</span>
				<Segmented
					label="Randomness"
					bind:value={bits}
					options={[
						{ value: '128', label: '128 bits' },
						{ value: '192', label: '192 bits' },
						{ value: '256', label: '256 bits' }
					]}
				/>
			</div>
			<div class="field">
				<span class="field-label">Characters</span>
				<Dropdown
					label="Characters"
					align="start"
					bind:value={encoding}
					options={[
						{ value: 'base62', label: 'Base62', note: 'A–Z a–z 0–9' },
						{ value: 'hex', label: 'Hex' },
						{ value: 'base64url', label: 'Base64url' },
						{ value: 'crockford', label: 'Crockford Base32' }
					]}
				/>
			</div>
			<label class="switch ck"><input type="checkbox" bind:checked={checksum} /> Checksum</label>
		</div>
</div>

<section class="card" aria-labelledby="keys-title">
	<div class="card-head">
		<h2 class="card-title" id="keys-title">API keys</h2>
		<div class="card-actions">
			<button type="button" class="btn" onclick={() => roll++}>
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3" /></svg>
				Regenerate
			</button>
		</div>
	</div>
	{#if error}
		<p class="notice is-error" role="alert">{error}</p>
	{:else}
		<ul>
			{#each keys as k, i (i)}
				<li><code>{k}</code><CopyButton value={k} label="Copy key" compact /></li>
			{/each}
		</ul>
	{/if}
</section>

<section class="card other" aria-labelledby="other-title">
	<div class="card-head">
		<h2 class="card-title" id="other-title">Other secrets and IDs</h2>
	</div>
	<ValueList rows={others} />
</section>

<section class="card other">
	<div class="card-head">
		<label class="card-title" for="key-verify">Check a key’s checksum</label>
		{#if verified !== null}
			<span class="hint" class:bad={!verified}>{verified ? 'Checksum matches' : 'Checksum doesn’t match'}</span>
		{/if}
	</div>
	<div class="card-body">
		<input id="key-verify" class="input is-data" bind:value={verify} placeholder="Paste a key made with “Checksum” on" spellcheck="false" autocomplete="off" />
	</div>
</section>

<div class="notes">
	<p>
		Every character comes from <code>crypto.getRandomValues</code> with rejection sampling. 128 bits is already far beyond
		guessing; more only helps if you expect the key to outlive the algorithms around it.
	</p>
	<p>
		The prefix is there for people and tools: it says what the key is for and lets secret scanners spot a leaked one. The
		checksum is the last 6 characters, a CRC32 of the rest in Base62, the same idea GitHub uses for its tokens. Your API
		can reject a mistyped or made-up key without touching the database. It adds no security; store keys hashed (e.g.
		SHA-256) like passwords.
	</p>
</div>

<style>
	.opts {
		margin-bottom: 20px;
	}
	.fields {
		align-items: flex-end;
	}
	.ck {
		padding-bottom: 8px;
	}
	h2 {
		margin: 0;
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 14px 16px 14px 24px;
	}
	li + li {
		border-top: 1px solid var(--line);
	}
	code {
		flex: 1;
		min-width: 0;
		font-family: var(--font-mono);
		font-size: 15px;
		word-break: break-all;
		user-select: all;
	}
	.other {
		margin-top: 24px;
	}
	.bad {
		color: var(--danger);
	}
</style>
