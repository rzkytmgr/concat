<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { processLines, type LineOrder } from '@concat/core';
	import TextTransform from '#lib/components/TextTransform.svelte';

	let order = $state<LineOrder>('az');
	let ignoreCase = $state(true);
	let unique = $state(false);
	let trim = $state(false);
	let removeEmpty = $state(true);
	let roll = $state(0);

	const transform = (input: string) => {
		void roll;
		return processLines(input, { order, ignoreCase, unique, trim, removeEmpty });
	};
</script>

<TextTransform id="lines" {transform} inputLabel="Lines" outputLabel="Result" placeholder={'One item per line\nbanana\nApple\nitem 10\nitem 2'}>
	{#snippet options()}
		<div class="fields">
			<div class="field">
				<span class="field-label">Order</span>
				<Dropdown
					label="Order"
					align="start"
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
			</div>
			{#if order === 'shuffle'}
				<button type="button" class="btn quiet" onclick={() => roll++}>Shuffle again</button>
			{/if}
			<label class="switch"><input type="checkbox" bind:checked={ignoreCase} /> Ignore case</label>
			<label class="switch"><input type="checkbox" bind:checked={unique} /> Remove duplicates</label>
			<label class="switch"><input type="checkbox" bind:checked={trim} /> Trim each line</label>
			<label class="switch"><input type="checkbox" bind:checked={removeEmpty} /> Drop empty lines</label>
		</div>
	{/snippet}
	{#snippet footer()}
		<p>
			Sorting follows your browser's language rules, so accented letters land next to their plain versions instead of
			after Z. “Ignore case” applies to both sorting and duplicate removal; the first copy of a duplicate is the one kept.
		</p>
	{/snippet}
</TextTransform>

<style>
	.switch,
	.btn {
		height: 40px;
	}
</style>
