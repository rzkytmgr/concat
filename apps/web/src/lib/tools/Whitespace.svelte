<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { cleanWhitespace } from '@concat/core';
	import TextTransform from '#lib/components/TextTransform.svelte';

	let trimLines = $state(true);
	let collapseSpaces = $state(true);
	let squeezeEmptyLines = $state(true);
	let removeEmptyLines = $state(false);
	let tabs = $state(0);
	let joinLines = $state(false);
	let removeAll = $state(false);

	const transform = (input: string) =>
		cleanWhitespace(input, {
			trimLines,
			collapseSpaces,
			squeezeEmptyLines,
			removeEmptyLines,
			tabsToSpaces: Number(tabs),
			joinLines,
			removeAll
		});
</script>

<TextTransform id="ws" {transform} outputLabel="Cleaned">
	{#snippet options()}
		<div class="grid" class:off={removeAll}>
			<label class="switch"><input type="checkbox" bind:checked={trimLines} disabled={removeAll} /> Trim start and end of lines</label>
			<label class="switch"><input type="checkbox" bind:checked={collapseSpaces} disabled={removeAll} /> Collapse repeated spaces</label>
			<label class="switch"><input type="checkbox" bind:checked={squeezeEmptyLines} disabled={removeAll || removeEmptyLines} /> At most one empty line in a row</label>
			<label class="switch"><input type="checkbox" bind:checked={removeEmptyLines} disabled={removeAll} /> Remove all empty lines</label>
			<label class="switch"><input type="checkbox" bind:checked={joinLines} disabled={removeAll} /> Join everything into one line</label>
			<div class="tabs">
				<span>Tabs</span>
				<Dropdown
					label="Tabs"
					align="start"
					disabled={removeAll}
					bind:value={tabs}
					options={[
						{ value: 0, label: 'Keep tabs' },
						{ value: 2, label: '2 spaces' },
						{ value: 4, label: '4 spaces' },
						{ value: 8, label: '8 spaces' }
					]}
				/>
			</div>
		</div>
		<div class="all">
			<label class="switch"><input type="checkbox" bind:checked={removeAll} /> Remove every whitespace character, including line breaks</label>
		</div>
	{/snippet}
	{#snippet footer()}
		<p>
			Non-breaking spaces (<code>U+00A0</code>) and other Unicode spaces are treated as ordinary spaces when collapsing,
			which helps with text copied from web pages and PDFs.
		</p>
	{/snippet}
</TextTransform>

<style>
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
		gap: 14px 28px;
	}
	.off {
		opacity: 0.45;
	}
	.tabs {
		display: flex;
		align-items: center;
		gap: 12px;
		font-size: 14px;
		color: var(--muted);
	}
	.all {
		margin-top: 18px;
		padding-top: 16px;
		border-top: 1px solid var(--line);
	}
</style>
