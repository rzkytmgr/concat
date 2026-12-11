<script lang="ts">
	import { formatJson } from '@concat/core';
	import Segmented from '#lib/components/Segmented.svelte';
	import TextTransform from '#lib/components/TextTransform.svelte';

	let indent = $state<'2' | '4' | 'tab' | 'min'>('2');
	let sortKeys = $state(false);

	const transform = (input: string) =>
		formatJson(input, { indent: indent === 'min' ? 0 : indent === 'tab' ? '\t' : Number(indent), sortKeys });
</script>

<TextTransform id="json" {transform} inputLabel="JSON" outputLabel="Formatted" monoOutput inputLang="json" outputLang="json" placeholder={'{"paste": "JSON here", "items": [1, 2, 3]}'}>
	{#snippet options()}
		<div class="fields">
			<div class="field">
				<span class="field-label">Indent</span>
				<Segmented
					label="Indent"
					bind:value={indent}
					options={[
						{ value: '2', label: '2 spaces' },
						{ value: '4', label: '4 spaces' },
						{ value: 'tab', label: 'Tab' },
						{ value: 'min', label: 'Minify' }
					]}
				/>
			</div>
			<label class="switch sk"><input type="checkbox" bind:checked={sortKeys} /> Sort keys A–Z</label>
		</div>
	{/snippet}
	{#snippet footer()}
		<p>
			Parsing uses the browser’s own <code>JSON.parse</code>, so what passes here is strict JSON: no comments, no trailing
			commas, keys in double quotes. When it fails, the message gives the line and column. Sorting keys is handy before
			diffing two documents; arrays keep their order.
		</p>
		<p>
			Numbers go through JavaScript’s 64-bit floats, so integers above 2<sup>53</sup> (some database IDs) lose their last
			digits. Keep those as strings.
		</p>
	{/snippet}
</TextTransform>

<style>
	.fields {
		align-items: flex-end;
	}
	.sk {
		padding-bottom: 8px;
	}
</style>
