<script lang="ts">
	import { lorem, type LoremUnit } from '@concat/core';
	import OutputCard from '#lib/components/OutputCard.svelte';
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
</script>

<div class="opts">
		<div class="fields">
			<div class="field">
				<span class="field-label">Generate</span>
				<Segmented
					label="Unit"
					bind:value={unit}
					options={[
						{ value: 'paragraphs', label: 'Paragraphs' },
						{ value: 'sentences', label: 'Sentences' },
						{ value: 'words', label: 'Words' }
					]}
				/>
			</div>
			<div class="field">
				<label class="field-label" for="lorem-count">How many</label>
				<input id="lorem-count" class="input num" type="number" min="1" {max} bind:value={count} />
			</div>
			<div class="switches">
				<label class="switch"><input type="checkbox" bind:checked={classicStart} /> Start with “Lorem ipsum…”</label>
				<label class="switch" class:off={unit !== 'paragraphs'}>
					<input type="checkbox" bind:checked={html} disabled={unit !== 'paragraphs'} /> Wrap in &lt;p&gt;
				</label>
			</div>
		</div>
</div>

<OutputCard id="lorem-out" lang={html && unit === 'paragraphs' ? 'html' : undefined} title="Placeholder text" value={output} hint="{words.toLocaleString()} words, {output.length.toLocaleString()} characters" rows={16}>
	{#snippet actions()}
		<button type="button" class="btn quiet" onclick={() => roll++}>
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3" /></svg>
			New text
		</button>
	{/snippet}
</OutputCard>

<div class="notes">
	<p>
		The words come from the usual Lorem ipsum passage, a scrambled section of Cicero’s <em>De finibus</em> that printers
		have used as filler since the 1500s. Sentences are 6 to 16 words and paragraphs 4 to 7 sentences, so the text wraps
		like real copy without anyone reading it.
	</p>
</div>

<style>
	.opts {
		margin-bottom: 20px;
	}
	.fields {
		align-items: flex-end;
	}
	.num {
		width: 110px;
	}
	.switches {
		display: flex;
		flex-wrap: wrap;
		gap: 12px 24px;
		padding-bottom: 8px;
	}
	.off {
		opacity: 0.5;
	}
	:global(#lorem-out) {
		font-family: var(--font-sans);
		font-size: 15px;
		line-height: 1.7;
	}
</style>
