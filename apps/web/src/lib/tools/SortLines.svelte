<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { processLines, type LineOrder } from '@concat/core';
	import Workspace from '#lib/components/Workspace.svelte';

	let input = $state('');
	let order = $state<LineOrder>('az');
	let ignoreCase = $state(true);
	let unique = $state(false);
	let trim = $state(false);
	let removeEmpty = $state(true);
	let roll = $state(0);

	const transform = (text: string) => {
		void roll;
		return processLines(text, { order, ignoreCase, unique, trim, removeEmpty });
	};

	const count = (s: string) => (s ? s.split('\n').length : 0);
	const dropped = $derived.by(() => {
		if (!input.trim()) return 0;
		return count(input) - count(transform(input));
	});

	const SAMPLE = ['banana', 'Apple', 'cherry', 'item 10', '', 'apple', 'item 2', '  date  ', 'Banana', '', 'item 1', 'éclair', 'fig'].join('\n');
</script>

<Workspace
	id="lines"
	name="Sort lines"
	bind:input
	{transform}
	inputLabel="Lines"
	outputLabel="Result"
	accept="text/*,.txt,.csv,.log,.md"
	ext="txt"
	saveName={(base) => `${base}.sorted.txt`}
	sample={SAMPLE}
	okLabel={order === 'shuffle' ? 'Shuffled' : order === 'keep' ? 'Cleaned' : 'Sorted'}
	extra={dropped > 0 ? `${dropped.toLocaleString()} ${dropped === 1 ? 'line' : 'lines'} removed` : ''}
	placeholder="One item per line. Paste a list here, drop a file, or press Ctrl+O to open one"
	outputPlaceholder="The sorted lines appear here as you type"
>
	{#snippet options()}
		<span class="opt-label" aria-hidden="true">Order</span>
		<Dropdown
			label="Order"
			bind:value={order}
			options={[
				{ value: 'az', label: 'A to Z' },
				{ value: 'za', label: 'Z to A' },
				{ value: 'natural', label: 'Natural', note: 'item 2 before item 10' },
				{ value: 'length', label: 'Shortest first' },
				{ value: 'reverse', label: 'Reverse current order' },
				{ value: 'shuffle', label: 'Shuffle' },
				{ value: 'keep', label: 'Keep current order' }
			]}
		/>
		{#if order === 'shuffle'}
			<button type="button" class="again" onclick={() => roll++}>Shuffle again</button>
		{/if}
		<label class="switch" title="Ignore case when sorting and when finding duplicates"><input type="checkbox" bind:checked={ignoreCase} /> Ignore case</label>
		<label class="switch" title="Remove duplicates; the first copy is kept"><input type="checkbox" bind:checked={unique} /> Unique</label>
		<label class="switch" title="Trim spaces at both ends of each line"><input type="checkbox" bind:checked={trim} /> Trim</label>
		<label class="switch" title="Drop empty lines"><input type="checkbox" bind:checked={removeEmpty} /> No empty lines</label>
	{/snippet}
	{#snippet notes()}
		<p>
			Sorting follows your browser's language rules, so accented letters land next to their plain versions instead of
			after Z. “Ignore case” applies to both sorting and duplicate removal; the first copy of a duplicate is the one kept.
		</p>
	{/snippet}
</Workspace>

<style>
	.again {
		height: 28px;
		padding: 0 10px;
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		background: var(--card);
		font: inherit;
		font-size: 13px;
		color: var(--text);
		cursor: pointer;
	}
	.again:hover {
		background: var(--hover-soft);
	}
</style>
