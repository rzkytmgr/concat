<script lang="ts">
	import { inferSchema, parseJson } from '@concat/core';
	import Workspace from '#lib/components/Workspace.svelte';

	let required = $state(true);
	let strict = $state(false);
	let formats = $state(true);
	let title = $state('');

	const transform = (input: string) =>
		JSON.stringify(inferSchema(parseJson(input), { required, strict, formats, title: title.trim() }), null, 2);

	const SAMPLE = JSON.stringify([
		{ id: 1, email: 'ada@example.com', joined: '2026-03-14T09:30:00Z', site: 'https://ada.example.com', tags: ['admin'], manager: null },
		{ id: 2, email: 'lin@example.com', joined: '2026-07-02T16:05:00Z', site: 'https://lin.example.com', tags: [], manager: 1, note: 'Part time' }
	]);
</script>

<Workspace
	id="schema"
	name="JSON Schema generator"
	{transform}
	inputLang="json"
	outputLang="json"
	inputLabel="Sample JSON"
	outputLabel="JSON Schema"
	accept=".json,application/json,text/plain"
	ext="json"
	mime="application/schema+json"
	saveName={(base) => `${base}.schema.json`}
	sample={SAMPLE}
	okLabel="Schema ready"
	errorLabel="Invalid JSON"
	placeholder="Paste sample JSON here, drop a .json file, or press Ctrl+O to open one"
	outputPlaceholder="The JSON Schema appears here as you type"
>
	{#snippet options()}
		<label class="opt-label" for="schema-title">Title</label>
		<input id="schema-title" class="input title" bind:value={title} placeholder="Optional" />
		<label class="switch" title="Mark fields required when every sample has them"><input type="checkbox" bind:checked={required} /> Required</label>
		<label class="switch" title="No extra properties: set additionalProperties to false"><input type="checkbox" bind:checked={strict} /> Strict</label>
		<label class="switch" title="Detect formats such as date-time, email, uuid and uri"><input type="checkbox" bind:checked={formats} /> Formats</label>
	{/snippet}
	<!-- No "Use as input": a schema isn't a sample to infer from. -->
	{#snippet outputTools()}{/snippet}
	{#snippet notes()}
		<p>
			The schema describes what is in the sample and nothing more. If the top level is an array of objects, every object
			is merged into one <code>items</code> schema: a field is required only when all of them have it, and a field that
			is sometimes a string and sometimes <code>null</code> gets both types. More varied samples give a better schema.
		</p>
		<p>
			“Detect formats” adds <code>date-time</code>, <code>date</code>, <code>email</code>, <code>uuid</code>,
			<code>uri</code> and <code>ipv4</code> when every value of a field looks like one. Validators treat
			<code>format</code> as a note unless format checking is turned on, so check how yours behaves. Things like minimums,
			patterns and enums can’t be guessed from one sample; add them by hand.
		</p>
	{/snippet}
</Workspace>

<style>
	.title {
		width: 150px;
		height: 30px;
		padding: 0 8px;
		font-size: 13px;
	}
</style>
