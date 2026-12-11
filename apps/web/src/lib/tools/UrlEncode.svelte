<script lang="ts">
	import { urlDecode, urlEncode, type UrlEncodeMode } from '@concat/core';
	import TextConverter, { type Direction } from '#lib/components/TextConverter.svelte';
	import Segmented from '#lib/components/Segmented.svelte';

	let mode = $state<Direction>('encode');
	let style = $state<UrlEncodeMode>('component');
	let plusAsSpace = $state(false);

	const convert = (m: Direction, input: string) =>
		m === 'encode' ? urlEncode(input, style) : urlDecode(input, { plusAsSpace });
</script>

<TextConverter
	id="url"
	bind:mode
	directions={{ encode: 'Encode', decode: 'Decode' }}
	labels={{ encode: ['Text', 'Encoded'], decode: ['Encoded', 'Text'] }}
	placeholders={{ encode: 'Type a value, a path or a whole URL', decode: 'Paste something like caf%C3%A9%20au%20lait' }}
	{convert}
>
	{#snippet options()}
		{#if mode === 'encode'}
			<Segmented
				label="What you are encoding"
				size="sm"
				bind:value={style}
				options={[
					{ value: 'component', label: 'Value' },
					{ value: 'uri', label: 'Full URL' },
					{ value: 'form', label: 'Form' }
				]}
			/>
		{:else}
			<label class="switch"><input type="checkbox" bind:checked={plusAsSpace} /> Treat + as space</label>
		{/if}
	{/snippet}
	{#snippet footer()}
		<ul>
			<li><strong>Value</strong> escapes everything except letters, digits and <code>-_.!~*'()</code>. Use it for a single query parameter or path segment.</li>
			<li><strong>Full URL</strong> leaves <code>: / ? # &amp; =</code> alone so the URL keeps its structure, and only escapes spaces and non-ASCII.</li>
			<li><strong>Form</strong> is like Value but writes spaces as <code>+</code>, the way HTML forms submit.</li>
		</ul>
	{/snippet}
</TextConverter>
