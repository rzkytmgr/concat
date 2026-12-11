<script lang="ts">
	import { htmlEscape, htmlUnescape } from '@concat/core';
	import TextConverter, { type Direction } from '#lib/components/TextConverter.svelte';

	let mode = $state<Direction>('encode');
	let nonAscii = $state(false);

	const convert = (m: Direction, input: string) => (m === 'encode' ? htmlEscape(input, { nonAscii }) : htmlUnescape(input));
</script>

<TextConverter
	id="ent"
	bind:mode
	directions={{ encode: 'Escape', decode: 'Unescape' }}
	labels={{ encode: ['Text', 'Escaped HTML'], decode: ['Escaped HTML', 'Text'] }}
	placeholders={{ encode: 'Paste text or markup to make safe for HTML', decode: 'Paste something like &lt;p&gt;Caf&#233;&lt;/p&gt;' }}
	{convert}
>
	{#snippet options()}
		{#if mode === 'encode'}
			<label class="switch"><input type="checkbox" bind:checked={nonAscii} /> Also escape non-ASCII</label>
		{/if}
	{/snippet}
	{#snippet footer()}
		<p>
			Escaping replaces <code>&amp; &lt; &gt; " '</code>, which covers text placed inside elements and quoted attributes.
			It is not enough for values placed inside <code>&lt;script&gt;</code>, <code>style</code> or unquoted attributes.
		</p>
		<p>
			Unescaping handles every numeric entity (<code>&amp;#233;</code>, <code>&amp;#xE9;</code>) and about sixty common
			named ones. Names outside that list are left as they are.
		</p>
	{/snippet}
</TextConverter>
