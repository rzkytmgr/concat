<script lang="ts">
	import type { Snippet } from 'svelte';
	import Workspace from './Workspace.svelte';
	import type { CodeLang } from '#lib/highlight.js';

	// One-way text tools (reverse, slugify, Base32, XOR…) in the full-window workspace. Short
	// options go in the menu bar (`options`); a row of fields goes under it (`toolbar`).
	let {
		id,
		name,
		transform,
		inputLabel = 'Text',
		outputLabel = 'Result',
		placeholder = 'Type or paste text',
		sample,
		okLabel = 'Done',
		saveName,
		inputLang = 'plain',
		outputLang = 'plain',
		options: toolOptions,
		toolbar: toolRow,
		footer
	}: {
		id: string;
		/** Tool name, for the menu bar's accessible label. */
		name: string;
		transform: (input: string) => string;
		inputLabel?: string;
		outputLabel?: string;
		placeholder?: string;
		/** Text for the Sample button; no button without it. */
		sample?: string;
		/** Status bar text when there is a result. */
		okLabel?: string;
		/** Save's file name from the opened file's name without extension (or "data"). */
		saveName?: (base: string) => string;
		inputLang?: CodeLang;
		outputLang?: CodeLang;
		/** Short controls on the right of the menu bar. */
		options?: Snippet;
		/** A row of fields under the menu bar, for tools with more settings. */
		toolbar?: Snippet;
		footer?: Snippet;
	} = $props();

	let input = $state('');

	// Computed here rather than by Workspace so input that is only spaces still transforms.
	const result = $derived.by(() => {
		if (!input) return { output: '', error: '' };
		try {
			return { output: transform(input), error: '' };
		} catch (e) {
			return { output: '', error: (e as Error).message };
		}
	});
</script>

{#snippet toolbarBody()}
	<div class="ws-row">{@render toolRow?.()}</div>
{/snippet}

<Workspace
	{id}
	{name}
	bind:input
	{result}
	{inputLabel}
	{outputLabel}
	{inputLang}
	{outputLang}
	placeholder={`${placeholder}, drop a file, or press Ctrl+O`}
	accept="text/*,.txt"
	saveName={saveName ?? ((base) => `${base}.${id}.txt`)}
	wrapLines
	{sample}
	{okLabel}
	options={toolOptions}
	toolbar={toolRow ? toolbarBody : undefined}
	notes={footer}
/>
