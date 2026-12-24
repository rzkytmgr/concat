<script lang="ts">
	import { lorem, type LoremUnit } from '@concat/core';
	import GeneratorWorkspace from '#lib/components/GeneratorWorkspace.svelte';
	import Segmented from '#lib/components/Segmented.svelte';

	let unit = $state<LoremUnit>('paragraphs');
	let count = $state(3);
	let classicStart = $state(true);
	let html = $state(false);
	let roll = $state(0);
	let output = $state('');

	$effect(() => {
		void roll;
		output = lorem({ unit, count, classicStart, html: html && unit === 'paragraphs' });
	});

	const words = $derived(output.replace(/<\/?p>/g, ' ').split(/\s+/).filter(Boolean).length);
	const max = $derived(unit === 'words' ? 10000 : 500);
	const asHtml = $derived(html && unit === 'paragraphs');
</script>

<GeneratorWorkspace
	id="lorem"
	name="Lorem ipsum generator"
	output={output}
	lang={asHtml ? 'html' : 'plain'}
	fileName={asHtml ? 'lorem-ipsum.html' : 'lorem-ipsum.txt'}
	mime={asHtml ? 'text/html' : 'text/plain'}
	outputLabel="Placeholder text"
	okLabel="{count.toLocaleString()} {unit === 'paragraphs' ? (count === 1 ? 'paragraph' : 'paragraphs') : unit === 'sentences' ? (count === 1 ? 'sentence' : 'sentences') : count === 1 ? 'word' : 'words'}"
	wrapLines
>
	{#snippet actions()}
		<button type="button" class="ws-mb" onclick={() => roll++} title="Make different text with the same settings">
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3" /></svg>
			New text
		</button>
	{/snippet}

	{#snippet options()}
		<Segmented
			label="Unit"
			size="sm"
			bind:value={unit}
			options={[
				{ value: 'paragraphs', label: 'Paragraphs' },
				{ value: 'sentences', label: 'Sentences' },
				{ value: 'words', label: 'Words' }
			]}
		/>
		<label class="opt"><span>How many</span><input id="lorem-count" class="ws-input num" type="number" min="1" {max} bind:value={count} /></label>
		<label class="switch"><input type="checkbox" bind:checked={classicStart} /> Start with “Lorem ipsum”</label>
		<label class="switch" class:off={unit !== 'paragraphs'}>
			<input type="checkbox" bind:checked={html} disabled={unit !== 'paragraphs'} /> Wrap in &lt;p&gt;
		</label>
	{/snippet}

	{#snippet status()}
		<span class="ws-counts">
			{#if unit !== 'words'}<span>{words.toLocaleString()} words</span>{/if}
			<span>{output.length.toLocaleString()} characters</span>
		</span>
	{/snippet}

	{#snippet notes()}
	<p>
		The words come from the usual Lorem ipsum passage, a scrambled section of Cicero’s <em>De finibus</em> that printers
		have used as filler since the 1500s. Sentences are 6 to 16 words and paragraphs 4 to 7 sentences, so the text wraps
		like real copy without anyone reading it.
	</p>
	{/snippet}
</GeneratorWorkspace>

<style>
	.opt {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-size: 13px;
		color: var(--muted);
	}
	.num {
		width: 76px;
	}
	.off {
		opacity: 0.5;
	}
	svg {
		width: 15px;
		height: 15px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
