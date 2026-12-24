<script lang="ts">
	import { formatJson } from '@concat/core';
	import Workspace from '#lib/components/Workspace.svelte';
	import JsonTree, { type TreeCommand } from '#lib/components/JsonTree.svelte';
	import Segmented from '#lib/components/Segmented.svelte';

	// JSON formatter on the shared workspace, plus a Tree view of the output.
	let indent = $state<'2' | '4' | 'tab' | 'min'>('2');
	let sortKeys = $state(false);

	const transform = (input: string) =>
		formatJson(input, { indent: indent === 'min' ? 0 : indent === 'tab' ? '\t' : Number(indent), sortKeys });

	const SAMPLE = JSON.stringify({
		name: 'concat',
		version: '0.1.0',
		private: true,
		tools: [
			{ slug: 'json-format', category: 'web', ready: true },
			{ slug: 'base64', category: 'encoding', ready: true }
		],
		updated: '2026-12-24T09:30:00Z'
	});

	// Output as text or as a collapsible tree. The tree parses the formatted output, so it
	// follows Sort keys.
	let view = $state<'text' | 'tree'>('text');
	let treeCommand = $state<TreeCommand>({ open: true, n: 0 });

	let note = $state('');
	let noteTimer: ReturnType<typeof setTimeout> | undefined;
	function flash(text: string) {
		note = text;
		clearTimeout(noteTimer);
		noteTimer = setTimeout(() => (note = ''), 1800);
	}
	async function copyPath(path: string) {
		try {
			await navigator.clipboard.writeText(path);
			flash(`Copied ${path}`);
		} catch {
			flash('Could not copy the path');
		}
	}
</script>

{#snippet treeBody({ output }: { output: string })}
	<div class="tree" role="region" aria-label="JSON tree">
		{#if output}
			{#key output}
				<JsonTree value={JSON.parse(output)} command={treeCommand} oncopy={copyPath} />
			{/key}
		{:else}
			<p class="empty">The tree appears here once the input is valid JSON.</p>
		{/if}
	</div>
{/snippet}

<Workspace
	id="json"
	name="JSON formatter"
	{transform}
	inputLang="json"
	outputLang="json"
	accept=".json,application/json,text/plain"
	ext="json"
	mime="application/json"
	saveName={(base) => `${base}${indent === 'min' ? '.min' : '.formatted'}.json`}
	sample={SAMPLE}
	okLabel="Valid JSON"
	errorLabel="Invalid JSON"
	placeholder="Paste JSON here, drop a .json file, or press Ctrl+O to open one"
	outputPlaceholder="The formatted JSON appears here as you type"
	{note}
	outputBody={view === 'tree' ? treeBody : undefined}
>
	{#snippet options()}
		<span class="opt-label" aria-hidden="true">Indent</span>
		<Segmented
			label="Indent"
			size="sm"
			bind:value={indent}
			options={[
				{ value: '2', label: '2' },
				{ value: '4', label: '4' },
				{ value: 'tab', label: 'Tab' },
				{ value: 'min', label: 'Minify' }
			]}
		/>
		<label class="switch"><input type="checkbox" bind:checked={sortKeys} /> Sort keys</label>
	{/snippet}

	{#snippet outputTools({ result, useOutput })}
		<Segmented label="Output view" size="sm" bind:value={view} options={[{ value: 'text', label: 'Text' }, { value: 'tree', label: 'Tree' }]} />
		{#if view === 'tree'}
			<button type="button" class="link push" onclick={() => (treeCommand = { open: true, n: treeCommand.n + 1 })} disabled={!result.output}>Expand all</button>
			<button type="button" class="link" onclick={() => (treeCommand = { open: false, n: treeCommand.n + 1 })} disabled={!result.output}>Collapse all</button>
		{:else}
			<button type="button" class="link push" onclick={useOutput} disabled={!result.output} title="Replace the input with this result">Use as input</button>
		{/if}
	{/snippet}

	{#snippet notes()}
		<p>
			Parsing uses the browser’s own <code>JSON.parse</code>, so what passes here is strict JSON: no comments, no trailing
			commas, keys in double quotes. When it fails, the message gives the line and column. Sorting keys is handy before
			diffing two documents; arrays keep their order.
		</p>
		<p>
			Numbers go through JavaScript’s 64-bit floats, so integers above 2<sup>53</sup> (some database IDs) lose their last
			digits. Keep those as strings.
		</p>
	{/snippet}
</Workspace>

<style>
	.tree {
		flex: 1;
		min-height: 0;
		overflow: auto;
		padding: 12px 12px 24px 8px;
		background: var(--well);
	}
	.empty {
		margin: 6px 10px;
		font-size: 13.5px;
		color: var(--faint);
	}
</style>
