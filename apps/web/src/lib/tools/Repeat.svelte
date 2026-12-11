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

<TextTransform id="rep" {transform} outputLabel="Repeated">
	{#snippet options()}
		<div class="fields">
			<div class="field">
				<label class="field-label" for="rep-n">Times</label>
				<input id="rep-n" class="input n" type="number" min="0" max="100000" bind:value={count} />
			</div>
			<div class="field">
				<span class="field-label">Between copies</span>
				<Dropdown
					label="Between copies"
					align="start"
					bind:value={sepKind}
					options={[
						{ value: 'newline', label: 'New line' },
						{ value: 'space', label: 'Space' },
						{ value: 'comma', label: 'Comma and space' },
						{ value: 'none', label: 'Nothing' },
						{ value: 'custom', label: 'Custom…' }
					]}
				/>
			</div>
			{#if sepKind === 'custom'}
				<div class="field">
					<label class="field-label" for="rep-custom">Custom separator</label>
					<input id="rep-custom" class="input is-data custom" bind:value={custom} spellcheck="false" />
				</div>
				<span class="field-help">Use \n for a line break and \t for a tab.</span>
			{/if}
		</div>
	{/snippet}
</TextTransform>

<style>
	.n {
		width: 120px;
	}
	.custom {
		width: 160px;
	}
	.field-help {
		padding-bottom: 10px;
	}
</style>
