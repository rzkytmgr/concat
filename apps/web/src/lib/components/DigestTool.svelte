<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { bytesToBase64, bytesToHex, utf8Encode } from '@concat/core';
	import Dropdown from './Dropdown.svelte';
	import Segmented from './Segmented.svelte';
	import Workspace from './Workspace.svelte';

	// Hash tools (MD5, SHA, HMAC) in the full-window workspace: text on the left, the digest on
	// the right in large type with a note on the algorithm. Algorithm and output format sit in
	// the menu bar; `before` (e.g. HMAC's key) gets the row under it.
	let {
		id,
		name,
		algorithms,
		initial,
		compute,
		inputLabel = 'Input text',
		outputLabel = 'Digest',
		before,
		footer,
		waiting = ''
	}: {
		id: string;
		/** Tool name, for the menu bar's accessible label. */
		name: string;
		algorithms: { name: string; note: string }[];
		initial?: string;
		compute: (algorithm: string, bytes: Uint8Array<ArrayBuffer>) => Uint8Array | Promise<Uint8Array>;
		inputLabel?: string;
		outputLabel?: string;
		before?: Snippet;
		footer?: Snippet;
		/** Shown instead of a digest while something else is needed first, e.g. a key. */
		waiting?: string;
	} = $props();

	let input = $state('');
	let format = $state<'hex' | 'base64'>('hex');
	let uppercase = $state(false);
	let algorithm = $state(untrack(() => initial ?? algorithms[0].name));
	let digest = $state<Uint8Array>();
	let error = $state('');
	let busy = $state(false);

	const current = $derived(algorithms.find((a) => a.name === algorithm) ?? algorithms[0]);

	let run = 0;
	$effect(() => {
		const bytes = utf8Encode(input);
		const alg = algorithm;
		const fn = compute;
		const id = ++run;
		if (waiting) {
			digest = undefined;
			error = '';
			busy = false;
			return;
		}
		busy = true;
		Promise.resolve()
			.then(() => fn(alg, bytes))
			.then(
				(d) => {
					if (id !== run) return;
					digest = d;
					error = '';
					busy = false;
				},
				(e: Error) => {
					if (id !== run) return;
					digest = undefined;
					error = e.message;
					busy = false;
				}
			);
	});

	const output = $derived(!digest ? '' : format === 'base64' ? bytesToBase64(digest) : bytesToHex(digest, { uppercase }));
	const bits = $derived(digest ? digest.length * 8 : 0);
	const result = $derived({ output: error ? '' : output, error });
</script>

{#snippet beforeRow()}
	<div class="ws-row">{@render before?.()}</div>
{/snippet}

<Workspace
	{id}
	{name}
	bind:input
	{result}
	busy={busy && !digest}
	{inputLabel}
	{outputLabel}
	placeholder="Type or paste the text you want to hash, drop a file, or press Ctrl+O"
	accept="text/*,.txt"
	saveName={(base) => `${base}.${algorithm.toLowerCase()}.txt`}
	wrapLines
	okLabel={`${algorithm} · ${bits}-bit${input ? '' : ' · of empty input'}`}
	idleLabel={waiting ? 'Waiting for a key' : 'Waiting for input'}
	errorLabel="Could not hash"
	toolbar={before ? beforeRow : undefined}
	notes={footer}
>
	{#snippet options()}
		{#if algorithms.length > 1}
			<span class="opt-label" aria-hidden="true">Algorithm</span>
			<Dropdown label="Algorithm" bind:value={algorithm} options={algorithms.map((a) => ({ value: a.name, label: a.name, note: a.note }))} />
		{/if}
		<Segmented
			label="Output format"
			size="sm"
			bind:value={format}
			options={[
				{ value: 'hex', label: 'Hex' },
				{ value: 'base64', label: 'Base64' }
			]}
		/>
		<label class="switch" class:off={format !== 'hex'}>
			<input type="checkbox" bind:checked={uppercase} disabled={format !== 'hex'} /> Uppercase
		</label>
	{/snippet}

	{#snippet outputTools()}
		<span class="alg push">{algorithm}{bits ? ` · ${bits}-bit` : ''}</span>
	{/snippet}

	{#snippet outputBody({ output: out })}
		<div class="digest">
			{#if out}
				<output id="{id}-out" class="value" aria-label={outputLabel}>{out}</output>
				<p class="meta">{out.length} characters{input ? '' : ' · digest of empty input'}</p>
			{:else}
				<p class="wait">{waiting || 'The digest appears here as you type.'}</p>
			{/if}
			{#if current.note}<p class="about">{current.note}</p>{/if}
		</div>
	{/snippet}
</Workspace>

<style>
	.alg {
		margin-left: auto;
		font-family: var(--font-mono);
		font-size: 12.5px;
		color: var(--muted);
	}
	.digest {
		display: flex;
		flex-direction: column;
		gap: 10px;
		flex: 1;
		min-height: 0;
		padding: 20px 24px;
		overflow: auto;
		background: var(--well);
	}
	.value {
		display: block;
		font-family: var(--font-mono);
		font-size: 17px;
		line-height: 1.6;
		word-break: break-all;
		color: var(--text);
		user-select: all;
	}
	.meta,
	.wait {
		margin: 0;
		font-size: 13px;
		color: var(--faint);
	}
	.about {
		margin: 8px 0 0;
		padding-top: 12px;
		border-top: 1px solid var(--line);
		font-size: 13px;
		line-height: 1.5;
		color: var(--muted);
	}
	.off {
		opacity: 0.45;
	}
</style>
