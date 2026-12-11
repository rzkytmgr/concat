<script lang="ts" module>
	export type Direction = 'encode' | 'decode';
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import CopyButton from './CopyButton.svelte';
	import Segmented from './Segmented.svelte';

	let {
		id,
		mode = $bindable('encode'),
		directions,
		labels,
		placeholders,
		convert,
		options,
		footer
	}: {
		id: string;
		mode?: Direction;
		directions: Record<Direction, string>;
		labels: Record<Direction, [string, string]>;
		placeholders: Record<Direction, string>;
		convert: (mode: Direction, input: string) => string;
		options?: Snippet;
		footer?: Snippet;
	} = $props();

	let input = $state('');
	const encoding = $derived(mode === 'encode');

	const result = $derived.by(() => {
		if (!input) return { output: '', error: '' };
		try {
			return { output: convert(mode, input), error: '' };
		} catch (e) {
			return { output: '', error: (e as Error).message };
		}
	});

	const count = (s: string) => {
		const n = [...s].length;
		return `${n.toLocaleString()} ${n === 1 ? 'character' : 'characters'}`;
	};

	function swap() {
		input = result.output;
		mode = encoding ? 'decode' : 'encode';
	}
</script>

<div class="toolbar">
	<Segmented
		label="Direction"
		bind:value={mode}
		options={[
			{ value: 'encode', label: directions.encode },
			{ value: 'decode', label: directions.decode }
		]}
	/>
	{@render options?.()}
	<button type="button" class="btn quiet end" onclick={swap} disabled={!result.output}>
		<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5.5h9.5L10 3M13 10.5H3.5L6 13" /></svg>
		Swap input and output
	</button>
</div>

<div class="io">
	<div class="card">
		<div class="card-head">
			<label class="card-title" for="{id}-in">{labels[mode][0]}</label>
			<span class="hint">{count(input)}</span>
			<div class="card-actions">
				<button type="button" class="btn quiet" onclick={() => (input = '')} disabled={!input}>Clear</button>
			</div>
		</div>
		<textarea
			id="{id}-in"
			class="editor"
			class:is-data={!encoding}
			bind:value={input}
			spellcheck="false"
			placeholder={placeholders[mode]}
		></textarea>
	</div>

	<div class="card">
		<div class="card-head">
			<label class="card-title" for="{id}-out">{labels[mode][1]}</label>
			<span class="hint">{count(result.output)}</span>
			<div class="card-actions">
				<CopyButton value={result.output} label="Copy result" />
			</div>
		</div>
		{#if result.error}
			<p class="notice is-error" role="alert">
				<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 5v3.5M8 11h.01" /></svg>
				{result.error}
			</p>
		{:else}
			<textarea
				id="{id}-out"
				class="editor"
				class:is-data={encoding}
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
	.io {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: start;
	}
	.editor {
		min-height: 380px;
	}
	@media (max-width: 1100px) {
		.io {
			grid-template-columns: 1fr;
		}
		.editor {
			min-height: 220px;
		}
	}
</style>
