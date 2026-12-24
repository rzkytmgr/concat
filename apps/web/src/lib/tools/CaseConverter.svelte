<script lang="ts">
	import { caseStyles, convertCase, type CaseStyle } from '@concat/core';
	import Workspace from '#lib/components/Workspace.svelte';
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

	// Line by line, so a list of names becomes a list of identifiers instead of one long one.
	const transform = (text: string) =>
		text
			.split('\n')
			.map((line) => convertCase(line, style))
			.join('\n');
	const SAMPLE = 'user account ID\ngetUserAccountId\nXMLHttpRequest handler\nthe quick brown fox. jumps over';
</script>

<Workspace
	id="case"
	name="Case converter"
	bind:input
	{transform}
	inputLabel="Text"
	outputLabel={meta[style].name}
	placeholder="e.g. user account ID, or getUserAccountId. Drop a file or press Ctrl+O"
	accept="text/*,.txt"
	saveName={(base) => `${base}.${style}.txt`}
	sample={SAMPLE}
	okLabel={meta[style].name}
	extra={meta[style].note}
>
	{#snippet options()}
		<span class="opt-label" aria-hidden="true">Case</span>
		<Dropdown label="Case" bind:value={style} options={caseStyles.map((s) => ({ value: s, label: meta[s].name, note: meta[s].note }))} />
	{/snippet}

	{#snippet notes()}
		<p>
			The programming styles split words at spaces, punctuation and case changes, so <code>XMLHttpRequest</code> becomes
			<code>xml_http_request</code>. Title and sentence case keep your punctuation and spacing, but lower-case everything
			first, which also lowers acronyms and names. Each line is converted on its own.
		</p>
	{/snippet}
</Workspace>
