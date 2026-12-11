<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { bytesToBase64, bytesToHex, utf8Encode } from '@concat/core';
	import CopyButton from './CopyButton.svelte';
	import Dropdown from './Dropdown.svelte';
	import Segmented from './Segmented.svelte';

	let {
		id,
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
		algorithms: { name: string; note: string }[];
		initial?: string;
		compute: (algorithm: string, bytes: Uint8Array<ArrayBuffer>) => Uint8Array | Promise<Uint8Array>;
		inputLabel?: string;
		outputLabel?: string;
		before?: Snippet;
		footer?: Snippet;
		waiting?: string;
	} = $props();

	let input = $state('');
	let format = $state<'hex' | 'base64'>('hex');
	let uppercase = $state(false);
	let algorithm = $state(untrack(() => initial ?? algorithms[0].name));
	let digest = $state<Uint8Array>();
	let error = $state('');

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
			return;
		}
		Promise.resolve()
			.then(() => fn(alg, bytes))
			.then(
				(d) => {
					if (id !== run) return;
					digest = d;
					error = '';
				},
				(e: Error) => {
					if (id !== run) return;
					digest = undefined;
					error = e.message;
				}
			);
	});

	const byteLength = $derived(utf8Encode(input).length);
	const output = $derived(!digest ? '' : format === 'base64' ? bytesToBase64(digest) : bytesToHex(digest, { uppercase }));
	const bits = $derived(digest ? digest.length * 8 : 0);
</script>

{@render before?.()}

<div class="toolbar">
	<Segmented
		label="Output format"
		bind:value={format}
		options={[
			{ value: 'hex', label: 'Hex' },
			{ value: 'base64', label: 'Base64' }
		]}
	/>
	<label class="switch" class:off={format !== 'hex'}>
		<input type="checkbox" bind:checked={uppercase} disabled={format !== 'hex'} /> Uppercase
	</label>
</div>

<div class="io">
	<div class="card">
		<div class="card-head">
			<label class="card-title" for="{id}-in">{inputLabel}</label>
			<span class="hint">{byteLength.toLocaleString()} {byteLength === 1 ? 'byte' : 'bytes'} as UTF-8</span>
			<div class="card-actions">
				<button type="button" class="btn quiet" onclick={() => (input = '')} disabled={!input}>Clear</button>
			</div>
		</div>
		<textarea id="{id}-in" class="editor" bind:value={input} spellcheck="false" placeholder="Type or paste the text you want to hash"></textarea>
	</div>

	<div class="card">
		<div class="card-head">
			<label class="card-title" for="{id}-out">{outputLabel}</label>
			{#if bits}<span class="hint">{bits}-bit{!input && !error ? ', of empty input' : ''}</span>{/if}
			<div class="card-actions">
				{#if algorithms.length > 1}
					<Dropdown
						label="Algorithm"
						bind:value={algorithm}
						options={algorithms.map((a) => ({ value: a.name, label: a.name, note: a.note }))}
					/>
				{:else}
					<span class="alg">{algorithm}</span>
				{/if}
				<CopyButton value={error ? '' : output} label="Copy {algorithm}" />
			</div>
		</div>
		{#if error}
			<p class="notice is-error" role="alert">
				<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 5v3.5M8 11h.01" /></svg>
				{error}
			</p>
		{:else}
			<textarea id="{id}-out" class="editor is-data" value={output} readonly spellcheck="false" placeholder={waiting}></textarea>
			<p class="about">{current.note}</p>
		{/if}
	</div>
</div>

{#if footer}
	<div class="notes">{@render footer()}</div>
{/if}

<style>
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
		min-height: 260px;
		resize: none;
	}
	.alg {
		font-size: 13.5px;
		font-weight: 500;
	}
	.about {
		margin: 0;
		padding: 12px 24px 14px;
		border-top: 1px solid var(--line);
		font-size: 13.5px;
		color: var(--faint);
	}
	.off {
		opacity: 0.45;
	}
	@media (max-width: 900px) {
		.io {
			grid-template-columns: 1fr;
		}
		.editor {
			min-height: 180px;
		}
	}
</style>
