<script lang="ts">
	import { inferSchema, parseJson } from '@concat/core';
	import TextTransform from '#lib/components/TextTransform.svelte';

	let required = $state(true);
	let strict = $state(false);
	let formats = $state(true);
	let title = $state('');

	const transform = (input: string) =>
		JSON.stringify(inferSchema(parseJson(input), { required, strict, formats, title: title.trim() }), null, 2);
</script>

<TextTransform
	id="schema"
	{transform}
	inputLabel="Sample JSON"
	outputLabel="JSON Schema"
	monoOutput
	inputLang="json"
	outputLang="json"
	placeholder={'[\n  { "id": 1, "email": "ada@example.com", "tags": ["admin"] },\n  { "id": 2, "email": "lin@example.com", "tags": [] }\n]'}
>
	{#snippet options()}
		<div class="fields">
			<div class="field">
				<label class="field-label" for="schema-title">Title</label>
				<input id="schema-title" class="input" bind:value={title} placeholder="Optional" />
			</div>
			<div class="switches">
				<label class="switch"><input type="checkbox" bind:checked={required} /> Mark fields required</label>
				<label class="switch"><input type="checkbox" bind:checked={strict} /> No extra properties</label>
				<label class="switch"><input type="checkbox" bind:checked={formats} /> Detect formats</label>
			</div>
		</div>
	{/snippet}
	{#snippet footer()}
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
</TextTransform>

<style>
	.fields {
		align-items: flex-end;
	}
	.switches {
		display: flex;
		flex-wrap: wrap;
		gap: 12px 24px;
		padding-bottom: 8px;
	}
</style>
