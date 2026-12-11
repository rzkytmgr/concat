<script lang="ts">
	import { highlight, type CodeLang } from '#lib/highlight.js';

	let {
		id,
		value = $bindable(''),
		lang,
		placeholder = '',
		minHeight,
		label,
		render
	}: {
		id?: string;
		value: string;
		lang?: CodeLang;
		placeholder?: string;
		minHeight?: string;
		label?: string;
		render?: (value: string) => string;
	} = $props();

	let back: HTMLPreElement;
	const html = $derived(render ? render(value) : highlight(value, lang ?? 'plain'));

	function sync(e: Event) {
		const t = e.currentTarget as HTMLTextAreaElement;
		back.scrollTop = t.scrollTop;
		back.scrollLeft = t.scrollLeft;
	}
</script>

<div class="code-edit" style:min-height={minHeight}>
	<pre bind:this={back} class="editor is-data layer" aria-hidden="true"><code>{@html html}</code>{'\n'}</pre>
	<textarea
		{id}
		class="editor is-data typing"
		style:min-height={minHeight}
		bind:value
		onscroll={sync}
		oninput={sync}
		spellcheck="false"
		autocapitalize="off"
		autocomplete="off"
		aria-label={label}
		{placeholder}
		data-lang={lang}
	></textarea>
</div>

<style>
	.code-edit {
		position: relative;
		display: flex;
		flex-direction: column;
		flex: 1;
	}
	.layer,
	.typing {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		scrollbar-gutter: stable;
	}
	.layer {
		position: absolute;
		inset: 0;
		min-height: 0;
		margin: 0;
		overflow: hidden;
		pointer-events: none;
		color: var(--text);
	}
	.typing {
		position: relative;
		flex: 1;
		color: transparent;
		caret-color: var(--text);
		background: transparent;
	}
	.typing::selection {
		background: color-mix(in srgb, var(--accent) 28%, transparent);
		color: transparent;
	}
	code {
		font: inherit;
		background: none;
		padding: 0;
		border: 0;
	}
</style>
