<script lang="ts">
	import { highlight, type CodeLang } from '#lib/highlight.js';

	let {
		id,
		value,
		lang,
		label,
		labelledby,
		rows,
		minHeight,
		placeholder = ''
	}: {
		id?: string;
		value: string;
		lang: CodeLang;
		label?: string;
		labelledby?: string;
		rows?: number;
		minHeight?: string;
		placeholder?: string;
	} = $props();

	const html = $derived(highlight(value, lang));
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<pre
	{id}
	class="editor is-data code"
	class:sized={rows !== undefined}
	style:--rows={rows}
	style:min-height={minHeight}
	tabindex="0"
	aria-label={labelledby ? undefined : label}
	aria-labelledby={labelledby}
	data-lang={lang}>{#if value}<code>{@html html}</code>{:else}<span class="ph">{placeholder}</span>{/if}</pre>

<style>
	.code {
		overflow: auto;
		background: var(--well);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		color: var(--text);
	}
	.sized {
		height: calc(var(--rows) * 1.75em + 44px);
		min-height: calc(var(--rows) * 1.75em + 44px);
	}
	.code:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	code {
		font: inherit;
		background: none;
		padding: 0;
		border: 0;
	}
	.ph {
		color: var(--faint);
	}
</style>
