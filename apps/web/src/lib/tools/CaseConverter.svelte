<script lang="ts">
	import { caseStyles, convertCase, type CaseStyle } from '@concat/core';
	import OutputCard from '#lib/components/OutputCard.svelte';
	import Dropdown from '#lib/components/Dropdown.svelte';

	let input = $state('');
	let style = $state<CaseStyle>('camel');

	const meta: Record<CaseStyle, { name: string; note: string }> = {
		lower: { name: 'lower case', note: 'Everything small' },
		upper: { name: 'UPPER CASE', note: 'Everything capital' },
		title: { name: 'Title Case', note: 'Each word capitalised' },
		sentence: { name: 'Sentence case', note: 'First word of each sentence' },
		camel: { name: 'camelCase', note: 'JS variables, JSON keys' },
		pascal: { name: 'PascalCase', note: 'Classes, components, types' },
		snake: { name: 'snake_case', note: 'Python, SQL columns' },
		constant: { name: 'CONSTANT_CASE', note: 'Constants, env vars' },
		kebab: { name: 'kebab-case', note: 'URLs, CSS classes, CLI flags' },
		dot: { name: 'dot.case', note: 'Config keys, i18n keys' },
		path: { name: 'path/case', note: 'File and route paths' }
	};

	const output = $derived(input ? convertCase(input, style) : '');
</script>

<div class="layout">
	<div class="card">
		<div class="card-head">
			<label class="card-title" for="case-in">Text</label>
			<div class="card-actions">
				<button type="button" class="btn quiet" onclick={() => (input = '')} disabled={!input}>Clear</button>
			</div>
		</div>
		<textarea id="case-in" class="editor" bind:value={input} spellcheck="false" placeholder="e.g. user account ID, or getUserAccountId"></textarea>
	</div>

	<OutputCard id="case-out" title="Result" value={output} rows={10} placeholder="The converted text shows up here">
		{#snippet actions()}
			<Dropdown label="Case" bind:value={style} options={caseStyles.map((s) => ({ value: s, label: meta[s].name, note: meta[s].note }))} />
		{/snippet}
	</OutputCard>
</div>

<div class="notes">
	<p>
		The programming styles split words at spaces, punctuation and case changes, so <code>XMLHttpRequest</code> becomes
		<code>xml_http_request</code>. Title and sentence case keep your punctuation and spacing, but lower-case everything
		first, which also lowers acronyms and names.
	</p>
</div>

<style>
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: stretch;
	}
	.layout > :global(.card) {
		display: flex;
		flex-direction: column;
	}
	.layout :global(.editor) {
		flex: 1;
		min-height: 260px;
	}
	@media (max-width: 900px) {
		.layout {
			grid-template-columns: 1fr;
		}
	}
</style>
