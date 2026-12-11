<script lang="ts">
	import { detectDataFormat, parseData, stringifyData, type DataFormat } from '@concat/core';
	import CodeEditor from '#lib/components/CodeEditor.svelte';
	import OutputCard from '#lib/components/OutputCard.svelte';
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
			return { output: '', error: `${NAMES[source]}: ${(e as Error).message}` };
		}
	});

	const lang = (f: DataFormat) => (f === 'csv' ? undefined : f);

	function swap() {
		const out = result.output;
		const next = source;
		from = to;
		to = next === to ? (to === 'json' ? 'yaml' : 'json') : next;
		if (out) input = out;
	}
</script>

<div class="opts">
	<div class="field">
		<span class="field-label">From</span>
		<Segmented
			label="From"
			bind:value={from}
			options={[
				{ value: 'auto', label: input.trim() && from === 'auto' ? `Auto (${NAMES[source]})` : 'Auto' },
				{ value: 'json', label: 'JSON' },
				{ value: 'yaml', label: 'YAML' },
				{ value: 'csv', label: 'CSV' },
				{ value: 'xml', label: 'XML' }
			]}
		/>
	</div>
	<button type="button" class="btn swap" onclick={swap} title="Swap: use the result as input" aria-label="Swap direction">
		<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5.5h10M10.5 3 13 5.5 10.5 8M13 10.5H3M5.5 8 3 10.5 5.5 13" /></svg>
	</button>
	<div class="field">
		<span class="field-label">To</span>
		<Segmented
			label="To"
			bind:value={to}
			options={[
				{ value: 'json', label: 'JSON' },
				{ value: 'yaml', label: 'YAML' },
				{ value: 'csv', label: 'CSV' },
				{ value: 'xml', label: 'XML' }
			]}
		/>
	</div>
</div>

<div class="opts more">
	{#if to !== 'csv'}
		<div class="field">
			<span class="field-label">Indent</span>
			<Segmented
				label="Indent"
				size="sm"
				bind:value={indent}
				options={[
					{ value: '2', label: '2 spaces' },
					{ value: '4', label: '4 spaces' }
				]}
			/>
		</div>
	{/if}
	{#if source === 'csv' || to === 'csv'}
		<div class="field">
			<label class="field-label" for="dc-delim">CSV separator</label>
			<Dropdown
				id="dc-delim"
				label="CSV separator"
				variant="field"
				bind:value={delimiter}
				options={[
					{ value: ',', label: 'Comma' },
					{ value: ';', label: 'Semicolon' },
					{ value: '\t', label: 'Tab' }
				]}
			/>
		</div>
	{/if}
	{#if source === 'csv'}
		<label class="switch"><input type="checkbox" bind:checked={inferTypes} /> Read numbers and true/false as values</label>
	{/if}
	{#if to === 'xml'}
		<div class="field">
			<label class="field-label" for="dc-root">Root element</label>
			<input id="dc-root" class="input is-data root" bind:value={xmlRoot} spellcheck="false" autocomplete="off" />
		</div>
	{/if}
</div>

<div class="io">
	<div class="card">
		<div class="card-head">
			<label class="card-title" for="dc-in">{NAMES[source]}</label>
			<div class="card-actions">
				<button type="button" class="btn quiet" onclick={() => (input = '')} disabled={!input}>Clear</button>
			</div>
		</div>
		<CodeEditor
			id="dc-in"
			lang={lang(source)}
			bind:value={input}
			placeholder={'Paste JSON, YAML, CSV or XML\n\n{"name": "concat", "tags": ["local", "fast"]}'}
		/>
	</div>
	<OutputCard
		id="dc-out"
		title={NAMES[to]}
		lang={lang(to) ?? 'plain'}
		value={result.output}
		error={result.error}
		filename="data.{EXT[to]}"
		mime={MIME[to]}
		placeholder="The converted data appears here"
		rows={18}
	/>
</div>

<div class="notes">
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
</div>

<style>
	.opts {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 14px 20px;
		margin-bottom: 16px;
	}
	.opts.more {
		margin-bottom: 20px;
		gap: 14px 28px;
	}
	.opts.more:empty {
		display: none;
	}
	.opts .switch {
		padding-bottom: 8px;
	}
	.swap {
		width: 36px;
		padding: 0;
		margin-bottom: 2px;
	}
	.root {
		width: 160px;
	}
	.io {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: stretch;
	}
	.io > :global(.card) {
		display: flex;
		flex-direction: column;
	}
	.io :global(.code-edit textarea) {
		min-height: 420px;
	}
	@media (max-width: 1100px) {
		.io {
			grid-template-columns: 1fr;
		}
	}
</style>
