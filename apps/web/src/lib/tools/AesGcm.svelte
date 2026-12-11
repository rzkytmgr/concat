<script lang="ts">
	import {
		aesGcmDecrypt,
		aesGcmEncrypt,
		aesGcmIterations,
		base64ToBytes,
		bytesToBase64,
		DEFAULT_PBKDF2_ITERATIONS,
		utf8Decode,
		utf8Encode
	} from '@concat/core';
	import CopyButton from '#lib/components/CopyButton.svelte';
	import Segmented from '#lib/components/Segmented.svelte';

	type Mode = 'encrypt' | 'decrypt';

	let mode = $state<Mode>('encrypt');
	let password = $state('');
	let showPassword = $state(false);
	let iterations = $state(DEFAULT_PBKDF2_ITERATIONS);
	let input = $state('');
	let output = $state('');
	let error = $state('');
	let busy = $state(false);
	let took = $state(0);

	const encrypting = $derived(mode === 'encrypt');

	const storedIterations = $derived.by(() => {
		if (encrypting || !input.trim()) return undefined;
		try {
			return aesGcmIterations(base64ToBytes(input));
		} catch {
			return undefined;
		}
	});

	$effect(() => {
		void [mode, password, input, iterations];
		output = '';
		error = '';
	});

	async function go() {
		if (busy || !input) return;
		busy = true;
		error = '';
		const start = performance.now();
		try {
			if (encrypting) {
				output = bytesToBase64(await aesGcmEncrypt(utf8Encode(input), password, { iterations }));
			} else {
				let data: Uint8Array<ArrayBuffer>;
				try {
					data = base64ToBytes(input);
				} catch (e) {
					throw new Error(`Ciphertext: ${(e as Error).message}`);
				}
				output = utf8Decode(await aesGcmDecrypt(data, password));
			}
			took = performance.now() - start;
		} catch (e) {
			output = '';
			error = (e as Error).message;
		} finally {
			busy = false;
		}
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
			e.preventDefault();
			go();
		}
	}
</script>

<div class="toolbar">
	<Segmented
		label="Mode"
		bind:value={mode}
		options={[
			{ value: 'encrypt', label: 'Encrypt' },
			{ value: 'decrypt', label: 'Decrypt' }
		]}
	/>
</div>

<div class="layout">
	<div class="card">
		<div class="card-body fields">
			<div class="field grow">
				<label class="field-label" for="aes-pw">Password</label>
				<div class="pw">
					<input
						id="aes-pw"
						class="input"
						type={showPassword ? 'text' : 'password'}
						bind:value={password}
						autocomplete={encrypting ? 'new-password' : 'current-password'}
						spellcheck="false"
						{onkeydown}
					/>
					<button type="button" class="btn quiet" onclick={() => (showPassword = !showPassword)} aria-pressed={showPassword}>
						{showPassword ? 'Hide' : 'Show'}
					</button>
				</div>
			</div>
			{#if encrypting}
				<div class="field iter">
					<label class="field-label" for="aes-iter">PBKDF2 iterations</label>
					<input id="aes-iter" class="input" type="number" min="1" step="1000" bind:value={iterations} />
				</div>
			{:else if storedIterations}
				<p class="field-help stored">Uses {storedIterations.toLocaleString()} PBKDF2 iterations, read from the ciphertext.</p>
			{/if}
		</div>
	</div>

	<div class="io">
		<div class="card">
			<div class="card-head">
				<label class="card-title" for="aes-in">{encrypting ? 'Plaintext' : 'Ciphertext'}</label>
				<div class="card-actions">
					<button type="button" class="btn quiet" onclick={() => (input = '')} disabled={!input}>Clear</button>
				</div>
			</div>
			<textarea
				id="aes-in"
				class="editor"
				class:is-data={!encrypting}
				bind:value={input}
				spellcheck="false"
				{onkeydown}
				placeholder={encrypting ? 'The text you want to protect' : 'Paste Base64 produced by this tool'}
			></textarea>
			<div class="run">
				<button type="button" class="btn primary" onclick={go} disabled={!input || !password || busy}>
					{busy ? (encrypting ? 'Encrypting…' : 'Decrypting…') : encrypting ? 'Encrypt' : 'Decrypt'}
				</button>
				<span class="hint"><kbd>Ctrl</kbd> + <kbd>Enter</kbd></span>
			</div>
		</div>

		<div class="card">
			<div class="card-head">
				<label class="card-title" for="aes-out">{encrypting ? 'Ciphertext' : 'Plaintext'}</label>
				{#if output}<span class="hint">took {Math.round(took)} ms</span>{/if}
				<div class="card-actions">
					<CopyButton value={output} label="Copy result" />
				</div>
			</div>
			{#if error}
				<p class="notice is-error" role="alert">
					<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 5v3.5M8 11h.01" /></svg>
					{error}
				</p>
			{:else}
				<textarea
					id="aes-out"
					class="editor"
					class:is-data={encrypting}
					value={output}
					readonly
					spellcheck="false"
					placeholder={busy ? 'Deriving the key…' : 'Press the button to see the result'}
				></textarea>
			{/if}
		</div>
	</div>
</div>

<div class="notes">
	<h2>How it works</h2>
	<p>
		The password goes through PBKDF2-HMAC-SHA256 with a random 16-byte salt to make a 256-bit AES key. The text is then
		encrypted with AES-GCM under a random 12-byte IV, which also adds a 16-byte tag so tampering is detected on decrypt.
		Every run uses a fresh salt and IV, so encrypting the same text twice gives different output.
	</p>
	<p>
		The Base64 output packs, in order: a version byte (<code>1</code>), the iteration count as a 32-bit big-endian number,
		the salt, the IV, and the ciphertext with its tag. Decrypting reads the iteration count from there, so you only need
		the password.
	</p>
	<p>
		The default of {DEFAULT_PBKDF2_ITERATIONS.toLocaleString()} iterations follows OWASP's current guidance for PBKDF2-SHA256.
		Lowering it makes guessing a weak password cheaper. A long passphrase matters more than the count.
	</p>
</div>

<style>
	.layout {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
	.pw {
		display: flex;
		gap: 8px;
	}
	.pw .btn {
		height: 40px;
	}
	.iter {
		width: 180px;
	}
	.stored {
		margin: 0 0 10px;
	}
	.io {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: stretch;
	}
	.io > .card {
		display: flex;
		flex-direction: column;
	}
	.editor {
		flex: 1;
		min-height: 280px;
		border-radius: 0;
	}
	.run {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 14px 24px;
		border-top: 1px solid var(--line);
	}
	@media (max-width: 1100px) {
		.io {
			grid-template-columns: 1fr;
		}
		.editor {
			min-height: 200px;
		}
	}
	@media (max-width: 640px) {
		.iter {
			width: 100%;
		}
		.run {
			padding: 12px 18px;
		}
		.run .hint {
			display: none;
		}
	}
</style>
