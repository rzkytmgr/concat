<script lang="ts">
	import { detectDataFormat, parseData, stringifyData, type DataFormat } from '@concat/core';
	import Workspace from '#lib/components/Workspace.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import Dropdown from '#lib/components/Dropdown.svelte';

	const NAMES: Record<DataFormat, string> = { json: 'JSON', yaml: 'YAML', csv: 'CSV', xml: 'XML' };
	const EXT: Record<DataFormat, string> = { json: 'json', yaml: 'yaml', csv: 'csv', xml: 'xml' };
	const MIME: Record<DataFormat, string> = {
		json: 'application/json',
		yaml: 'application/yaml',
		csv: 'text/csv',
		xml: 'application/xml'
	};

	let input = $state('');
	let from = $state<'auto' | DataFormat>('auto');
	let to = $state<DataFormat>('yaml');
	let indent = $state<'2' | '4'>('2');
	let delimiter = $state<',' | ';' | '\t'>(',');
	let inferTypes = $state(true);
	let xmlRoot = $state('root');

	const source = $derived<DataFormat>(from === 'auto' ? (input.trim() ? detectDataFormat(input) : 'json') : from);

	const result = $derived.by(() => {
		if (!input.trim()) return { output: '', error: '' };
		const o = { indent: Number(indent), csvDelimiter: delimiter, inferTypes, xmlRoot };
		try {
			return { output: stringifyData(parseData(input, source, o), to, o), error: '' };
		} catch (e) {
			// The YAML reader appends a code excerpt after a colon; the line and column are enough.
			const msg = (e as Error).message.split('\n')[0].replace(/:\s*$/, '');
			return { output: '', error: `${NAMES[source]}: ${msg}` };
		}
	});

	const lang = (f: DataFormat) => (f === 'csv' ? 'plain' : f);

	// Opening a file sets From by its extension (a .tsv also switches the separator to Tab).
	function onfile(name: string) {
		const ext = name.split('.').pop()?.toLowerCase();
		if (ext === 'json') from = 'json';
		else if (ext === 'yaml' || ext === 'yml') from = 'yaml';
		else if (ext === 'xml') from = 'xml';
		else if (ext === 'csv') from = 'csv';
		else if (ext === 'tsv') {
			from = 'csv';
			delimiter = '\t';
		}
	}

	const SAMPLE = JSON.stringify({
		tools: [
			{ slug: 'json-format', name: 'JSON formatter', category: 'web', ready: true, tags: ['json', 'pretty'], stats: { opens: 1280 } },
			{ slug: 'sql-format', name: 'SQL formatter', category: 'web', ready: true, tags: ['sql'], stats: { opens: 642 } },
			{ slug: 'base64', name: 'Base64', category: 'encoding', ready: true, tags: ['encode', 'decode'], stats: { opens: 2310 } }
		]
	});

	function swap() {
		const out = result.output;
		const next = source;
		from = to;
		to = next === to ? (to === 'json' ? 'yaml' : 'json') : next;
		if (out) input = out;
	}
</script>

<Workspace
	id="dc"
	name="Data format converter"
	bind:input
	{result}
	inputLang={lang(source)}
	outputLang={lang(to)}
	inputLabel="Input"
	outputLabel="Output"
	accept=".json,.yaml,.yml,.csv,.tsv,.xml,application/json,application/yaml,text/csv,application/xml,text/xml,text/plain"
	ext={EXT[to]}
	mime={MIME[to]}
	saveName={(base) => `${base}.${EXT[to]}`}
	{onfile}
	sample={SAMPLE}
	okLabel="Converted {NAMES[source]} to {NAMES[to]}"
	errorLabel="Could not read this {NAMES[source]}"
	placeholder="Paste JSON, YAML, CSV or XML here, drop a file, or press Ctrl+O to open one"
	outputPlaceholder="The converted {NAMES[to]} appears here as you type"
>
	{#snippet inputTools()}
		<Segmented
			label="From"
			size="sm"
			bind:value={from}
			options={[
				{ value: 'auto', label: input.trim() && from === 'auto' ? `Auto (${NAMES[source]})` : 'Auto' },
				{ value: 'json', label: 'JSON' },
				{ value: 'yaml', label: 'YAML' },
				{ value: 'csv', label: 'CSV' },
				{ value: 'xml', label: 'XML' }
			]}
		/>
	{/snippet}

	{#snippet outputTools({ result })}
		<Segmented
			label="To"
			size="sm"
			bind:value={to}
			options={[
				{ value: 'json', label: 'JSON' },
				{ value: 'yaml', label: 'YAML' },
				{ value: 'csv', label: 'CSV' },
				{ value: 'xml', label: 'XML' }
			]}
		/>
		<button type="button" class="link push" onclick={swap} disabled={!result.output} title="Use the result as input and swap From and To">
			Swap direction
		</button>
	{/snippet}

	{#snippet options()}
		{#if to !== 'csv'}
			<span class="opt-label" aria-hidden="true">Indent</span>
			<Segmented
				label="Indent"
				size="sm"
				bind:value={indent}
				options={[
					{ value: '2', label: '2' },
					{ value: '4', label: '4' }
				]}
			/>
		{/if}
		{#if source === 'csv' || to === 'csv'}
			<span class="opt-label" aria-hidden="true">Separator</span>
			<Dropdown
				label="CSV separator"
				bind:value={delimiter}
				options={[
					{ value: ',', label: 'Comma' },
					{ value: ';', label: 'Semicolon' },
					{ value: '\t', label: 'Tab' }
				]}
			/>
		{/if}
		{#if source === 'csv'}
			<label class="switch" title="Read numbers and true/false in CSV cells as values instead of text"><input type="checkbox" bind:checked={inferTypes} /> Typed values</label>
		{/if}
		{#if to === 'xml'}
			<label class="opt-label" for="dc-root">Root</label>
			<input id="dc-root" class="input is-data root" bind:value={xmlRoot} spellcheck="false" autocomplete="off" aria-label="XML root element" />
		{/if}
	{/snippet}

	{#snippet notes()}
	<p>
		CSV is flat, so nested objects become columns with dotted names like <code>address.city</code>, and a column named that
		way turns back into a nested object. Lists of plain values are joined with “; ”. When the top level is an object with a
		single list inside, the list becomes the rows.
	</p>
	<p>
		In XML, attributes appear as keys starting with <code>@</code> and mixed text as <code>#text</code>. Repeated elements
		become a list. XML has no types, so every value read from it is a string or number. YAML is written in a style that
		older YAML 1.1 readers understand too: values like <code>yes</code>, <code>on</code> or <code>0123</code> are quoted so
		they stay strings. Anchors and several documents separated by <code>---</code> are read.
	</p>
	{/snippet}
</Workspace>

<style>
	.root {
		width: 120px;
		height: 30px;
		padding: 0 8px;
		font-size: 13px;
	}
</style>
