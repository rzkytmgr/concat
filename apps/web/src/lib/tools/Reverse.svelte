<script lang="ts">
	import { reverseText, type ReverseMode } from '@concat/core';
	import Segmented from '#lib/components/Segmented.svelte';
	import TextTransform from '#lib/components/TextTransform.svelte';

	let mode = $state<ReverseMode>('characters');
	const transform = (input: string) => reverseText(input, mode);
</script>

<TextTransform id="rev" name="Reverse text" {transform} outputLabel="Reversed" sample={'Hello world 👍🏽\nsecond line here\nthird line'} okLabel="Reversed">
	{#snippet options()}
		<span class="opt-label" aria-hidden="true">Reverse</span>
		<Segmented
			label="What to reverse"
			size="sm"
			bind:value={mode}
			options={[
				{ value: 'characters', label: 'Characters' },
				{ value: 'words', label: 'Word order' },
				{ value: 'lines', label: 'Line order' }
			]}
		/>
	{/snippet}
	{#snippet footer()}
		<p>
			Characters are reversed as you see them, so <code>👍🏽</code> or <code>é</code> written with a combining accent stay
			in one piece. Word order is flipped within each line and the spacing between words is kept.
		</p>
	{/snippet}
</TextTransform>
