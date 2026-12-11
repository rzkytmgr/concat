<script lang="ts">
	import type { Snippet } from 'svelte';
	import CopyButton from './CopyButton.svelte';
	import CodeEditor from './CodeEditor.svelte';
	import CodeView from './CodeView.svelte';
	import type { CodeLang } from '#lib/highlight.js';

	let {
		id,
		transform,
		inputLabel = 'Text',
		outputLabel = 'Result',
		placeholder = 'Type or paste text',
		monoOutput = false,
		compact = false,
		inputLang,
		outputLang,
		options,
		footer
	}: {
		id: string;
		transform: (input: string) => string;
		inputLabel?: string;
		outputLabel?: string;
		placeholder?: string;
		monoOutput?: boolean;
		compact?: boolean;
		inputLang?: CodeLang;
		outputLang?: CodeLang;
		options?: Snippet;
		footer?: Snippet;
	} = $props();

	let input = $state('');

	const result = $derived.by(() => {
		if (!input) return { output: '', error: '' };
		try {
			return { output: transform(input), error: '' };
		} catch (e) {
			return { output: '', error: (e as Error).message };
		}
	});

	const describe = (s: string) => {
		const chars = [...s].length;
		const lines = s ? s.split('\n').length : 0;
		return `${chars.toLocaleString()} ${chars === 1 ? 'character' : 'characters'}${lines > 1 ? `, ${lines.toLocaleString()} lines` : ''}`;
	};
</script>

{#if options}
	<div class="opts">{@render options()}</div>
{/if}

<div class="io" class:compact>
	<div class="card">
		<div class="card-head">
			<label class="card-title" for="{id}-in">{inputLabel}</label>
			<span class="hint">{describe(input)}</span>
			<div class="card-actions">
				<button type="button" class="btn quiet" onclick={() => (input = '')} disabled={!input}>Clear</button>
			</div>
		</div>
		{#if inputLang}
			<CodeEditor id="{id}-in" lang={inputLang} bind:value={input} {placeholder} />
		{:else}
			<textarea id="{id}-in" class="editor" bind:value={input} spellcheck="false" {placeholder}></textarea>
		{/if}
	</div>

	<div class="card">
		<div class="card-head">
			{#if outputLang}
				<h2 class="card-title" id="{id}-out-label">{outputLabel}</h2>
			{:else}
				<label class="card-title" for="{id}-out">{outputLabel}</label>
			{/if}
			<span class="hint">{describe(result.output)}</span>
			<div class="card-actions">
				<button
					type="button"
					class="btn quiet"
					onclick={() => (input = result.output)}
					disabled={!result.output || result.output === input}
					title="Replace the input with this result"
				>
					Use as input
				</button>
				<CopyButton value={result.output} label="Copy result" />
			</div>
		</div>
		{#if result.error}
			<p class="notice is-error" role="alert">
				<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 5v3.5M8 11h.01" /></svg>
				{result.error}
			</p>
		{:else if outputLang}
			<CodeView id="{id}-out" lang={outputLang} value={result.output} labelledby="{id}-out-label" placeholder="The result appears here as you type" />
		{:else}
			<textarea
				id="{id}-out"
				class="editor"
				class:is-data={monoOutput}
				value={result.output}
				readonly
				spellcheck="false"
				placeholder="The result appears here as you type"
			></textarea>
		{/if}
	</div>
</div>

{#if footer}
	<div class="notes">{@render footer()}</div>
{/if}

<style>
	.opts {
		margin-bottom: 20px;
	}
	.io {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: start;
	}
	.io :global(textarea.editor),
	.io :global(pre.code) {
		min-height: 360px;
	}
	.compact {
		grid-template-columns: 1fr;
	}
	.compact :global(textarea.editor),
	.compact :global(pre.code) {
		min-height: 140px;
	}
	@media (max-width: 1100px) {
		.io {
			grid-template-columns: 1fr;
		}
		.io :global(textarea.editor),
		.io :global(pre.code) {
			min-height: 220px;
		}
	}
</style>
