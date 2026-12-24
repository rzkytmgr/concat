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
	import Segmented from '#lib/components/Segmented.svelte';
	import Workspace from '#lib/components/Workspace.svelte';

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

	// Ctrl+Enter runs from anywhere on the page, the editor included.
	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
			e.preventDefault();
			go();
		}
	}

	const result = $derived({ output, error });
	const verb = $derived(encrypting ? 'Encrypt' : 'Decrypt');
</script>

<svelte:window {onkeydown} />

<Workspace
	id="aes"
	name="AES-GCM encryption"
	bind:input
	{result}
	{busy}
	inputLabel={encrypting ? 'Plaintext' : 'Ciphertext'}
	outputLabel={encrypting ? 'Ciphertext' : 'Plaintext'}
	placeholder={encrypting ? 'The text you want to protect. Drop a file or press Ctrl+O' : 'Paste Base64 produced by this tool'}
	outputPlaceholder={busy ? 'Deriving the key…' : `Press ${verb} (Ctrl+Enter) to see the result`}
	accept="text/*,.txt"
	saveName={(base) => `${base}.${encrypting ? 'encrypted' : 'decrypted'}.txt`}
	wrapLines
	sample={encrypting ? 'Meet at the north entrance at 7. Bring the blue folder.' : undefined}
	okLabel={`${encrypting ? 'Encrypted' : 'Decrypted'} in ${Math.round(took)} ms`}
	idleLabel={!password ? 'Enter a password' : input ? `Ready to ${verb.toLowerCase()}` : 'Waiting for input'}
	errorLabel={encrypting ? 'Could not encrypt' : 'Could not decrypt'}
>
	{#snippet options()}
		<Segmented
			label="Mode"
			size="sm"
			bind:value={mode}
			options={[
				{ value: 'encrypt', label: 'Encrypt' },
				{ value: 'decrypt', label: 'Decrypt' }
			]}
		/>
	{/snippet}

	{#snippet toolbar()}
		<div class="ws-row">
			<label class="ws-field" for="aes-pw">Password</label>
			<span class="pw">
				<input
					id="aes-pw"
					class="ws-input"
					type={showPassword ? 'text' : 'password'}
					bind:value={password}
					autocomplete={encrypting ? 'new-password' : 'current-password'}
					spellcheck="false"
				/>
				<button type="button" class="ws-mb" onclick={() => (showPassword = !showPassword)} aria-pressed={showPassword}>
					{showPassword ? 'Hide' : 'Show'}
				</button>
			</span>
			{#if encrypting}
				<label class="ws-field">
					PBKDF2 iterations
					<input id="aes-iter" class="ws-input iter" type="number" min="1" step="1000" bind:value={iterations} />
				</label>
			{:else if storedIterations}
				<span class="stored">{storedIterations.toLocaleString()} PBKDF2 iterations, read from the ciphertext</span>
			{/if}
			<button type="button" class="btn primary run" onclick={go} disabled={!input || !password || busy} title="Ctrl+Enter">
				{busy ? (encrypting ? 'Encrypting…' : 'Decrypting…') : verb}
			</button>
		</div>
	{/snippet}

	{#snippet outputTools()}
		{#if output}<span class="took">took {Math.round(took)} ms</span>{/if}
	{/snippet}

	{#snippet notes()}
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
	{/snippet}
</Workspace>

<style>
	.pw {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		margin-left: -14px;
	}
	.pw input {
		width: 280px;
	}
	.iter {
		width: 110px;
	}
	.stored {
		font-size: 13px;
		color: var(--faint);
	}
	.run {
		height: 30px;
		margin-left: auto;
		padding: 0 16px;
		font-size: 13.5px;
	}
	.took {
		margin-left: auto;
		font-size: 12.5px;
		color: var(--faint);
	}
</style>
