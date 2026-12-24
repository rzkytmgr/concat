<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { repeatText } from '@concat/core';
	import TextTransform from '#lib/components/TextTransform.svelte';

	let count = $state(3);
	let sepKind = $state<'newline' | 'space' | 'none' | 'comma' | 'custom'>('newline');
	let custom = $state(' | ');

	const seps = { newline: '\n', space: ' ', none: '', comma: ', ' };

	const transform = (input: string) =>
		repeatText(input, Math.floor(Number(count)), sepKind === 'custom' ? custom.replace(/\\n/g, '\n').replace(/\\t/g, '\t') : seps[sepKind]);
</script>

<TextTransform id="rep" name="Repeat text" {transform} outputLabel="Repeated" sample="ha" okLabel="Repeated">
	{#snippet options()}
		<label class="opt">
			<span>Times</span>
			<input id="rep-n" class="ws-input n" type="number" min="0" max="100000" bind:value={count} />
		</label>
		<span class="opt-label" aria-hidden="true">Between</span>
		<Dropdown
			label="Between copies"
			bind:value={sepKind}
			options={[
				{ value: 'newline', label: 'New line' },
				{ value: 'space', label: 'Space' },
				{ value: 'comma', label: 'Comma and space' },
				{ value: 'none', label: 'Nothing' },
				{ value: 'custom', label: 'Custom…' }
			]}
		/>
		{#if sepKind === 'custom'}
			<input id="rep-custom" class="ws-input custom" bind:value={custom} spellcheck="false" aria-label="Custom separator" placeholder="e.g. \n or \t" title="Use \n for a line break and \t for a tab" />
		{/if}
	{/snippet}
</TextTransform>

<style>
	.opt {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-size: 13px;
		color: var(--muted);
	}
	.n {
		width: 84px;
	}
	.custom {
		width: 120px;
	}
</style>
