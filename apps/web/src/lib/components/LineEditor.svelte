<script lang="ts">
	import { highlight, type CodeLang } from '#lib/highlight.js';

	// A plain-textarea code editor with a line-number gutter, for the workspace tools.
	// The textarea sits over a highlighted <pre> of the same text; both scroll together and the
	// gutter follows vertically. With `wrap` on, long lines wrap and the gutter is hidden,
	// since a wrapped line would no longer line up with its number.
	let {
		id,
		value = $bindable(''),
		lang = 'plain',
		readonly = false,
		wrap = false,
		placeholder = '',
		label,
		errorLine,
		render,
		textarea = $bindable()
	}: {
		id?: string;
		value: string;
		lang?: CodeLang;
		readonly?: boolean;
		wrap?: boolean;
		placeholder?: string;
		label?: string;
		/** 1-based line to mark in the gutter, e.g. where a parse error is. */
		errorLine?: number;
		/** Custom HTML for the text layer instead of syntax colors, e.g. regex matches. Must escape the text. */
		render?: (value: string) => string;
		textarea?: HTMLTextAreaElement;
	} = $props();

	let back: HTMLPreElement;
	let gutter = $state<HTMLDivElement>();

	const html = $derived(render ? render(value) : highlight(value, lang));
	const lineCount = $derived(value ? value.split('\n').length : 1);

	function sync() {
		if (!textarea) return;
		back.scrollTop = textarea.scrollTop;
		back.scrollLeft = textarea.scrollLeft;
		if (marks) {
			marks.scrollTop = textarea.scrollTop;
			marks.scrollLeft = textarea.scrollLeft;
		}
		if (gutter) gutter.scrollTop = textarea.scrollTop;
	}

	// Keep the layers aligned when the text changes from outside (open file, clear, format).
	$effect(() => {
		void value;
		queueMicrotask(sync);
	});

	// Find (Ctrl+F inside the editor, or openFind() from outside). Matches are case-insensitive
	// and drawn on a layer of <mark>s under the highlighted text; the current one is stronger.
	let finding = $state(false);
	let query = $state('');
	let active = $state(0);
	let findInput = $state<HTMLInputElement>();
	let marks = $state<HTMLPreElement>();

	const matches = $derived.by(() => {
		if (!finding || !query) return [] as number[];
		const hay = value.toLowerCase();
		const needle = query.toLowerCase();
		const out: number[] = [];
		for (let at = hay.indexOf(needle); at !== -1 && out.length < 10000; at = hay.indexOf(needle, at + needle.length)) out.push(at);
		return out;
	});
	const escape = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
	const marksHtml = $derived.by(() => {
		if (!matches.length) return '';
		let html = '';
		let last = 0;
		matches.forEach((at, n) => {
			html += escape(value.slice(last, at)) + `<mark${n === active ? ' class="on"' : ''}>${escape(value.slice(at, at + query.length))}</mark>`;
			last = at + query.length;
		});
		return html + escape(value.slice(last));
	});

	export function openFind() {
		const selected = textarea ? value.slice(textarea.selectionStart, textarea.selectionEnd) : '';
		if (selected && !selected.includes('\n')) query = selected;
		finding = true;
		queueMicrotask(() => {
			findInput?.focus();
			findInput?.select();
		});
	}
	function closeFind() {
		const at = matches[active];
		finding = false;
		if (textarea) {
			textarea.focus();
			if (at !== undefined) textarea.setSelectionRange(at, at + query.length);
		}
	}
	// Scroll the match into view: selecting it in the focused textarea makes the browser
	// scroll there (wrapped or not), then focus goes back to the find box.
	function reveal() {
		const at = matches[active];
		if (at === undefined || !textarea) return;
		textarea.focus({ preventScroll: true });
		textarea.setSelectionRange(at, at + query.length);
		findInput?.focus({ preventScroll: true });
		queueMicrotask(sync);
	}
	function step(dir: 1 | -1) {
		if (!matches.length) return;
		active = (active + dir + matches.length) % matches.length;
		reveal();
	}
	$effect(() => {
		void query;
		active = 0;
	});
	$effect(() => {
		if (matches.length && active >= matches.length) active = 0;
	});

	function onfindkey(e: KeyboardEvent) {
		if (e.key === 'Enter') {
			e.preventDefault();
			step(e.shiftKey ? -1 : 1);
		} else if (e.key === 'Escape') {
			e.preventDefault();
			e.stopPropagation();
			closeFind();
		}
	}
	function oneditorkey(e: KeyboardEvent) {
		if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'f') {
			e.preventDefault();
			openFind();
		}
	}
</script>

<div class="line-editor" class:wrap class:readonly style:--digits={String(lineCount).length}>
	{#if !wrap}
		<div class="gutter" bind:this={gutter} aria-hidden="true">
			{#each { length: lineCount } as _, i (i)}
				<span class:err={errorLine === i + 1}>{i + 1}</span>
			{/each}
		</div>
	{/if}
	<div class="body">
		{#if marksHtml}
			<pre bind:this={marks} class="marks" aria-hidden="true">{@html marksHtml}{'\n'}</pre>
		{/if}
		<pre bind:this={back} class="layer" aria-hidden="true"><code>{@html html}</code>{'\n'}</pre>
		<textarea
			{id}
			bind:this={textarea}
			bind:value
			{readonly}
			{placeholder}
			aria-label={label}
			wrap={wrap ? 'soft' : 'off'}
			spellcheck="false"
			autocapitalize="off"
			autocomplete="off"
			onscroll={sync}
			oninput={sync}
			onkeydown={oneditorkey}
		></textarea>
		{#if finding}
			<div class="find" role="search">
				<input
					bind:this={findInput}
					bind:value={query}
					type="text"
					placeholder="Find"
					aria-label="Find in {label ?? 'text'}"
					spellcheck="false"
					onkeydown={onfindkey}
				/>
				<span class="count" aria-live="polite">{query ? (matches.length ? `${active + 1} of ${matches.length}` : 'No results') : ''}</span>
				<button type="button" onclick={() => step(-1)} disabled={!matches.length} aria-label="Previous match" title="Previous (Shift+Enter)">
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 10l4-4 4 4" /></svg>
				</button>
				<button type="button" onclick={() => step(1)} disabled={!matches.length} aria-label="Next match" title="Next (Enter)">
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" /></svg>
				</button>
				<button type="button" onclick={closeFind} aria-label="Close find" title="Close (Esc)">
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
				</button>
			</div>
		{/if}
	</div>
</div>

<style>
	.line-editor {
		--pad-y: 14px;
		--pad-x: 16px;
		position: relative;
		display: flex;
		flex: 1;
		min-height: 0;
		font-family: var(--font-mono);
		font-size: 13.5px;
		line-height: 1.7;
		letter-spacing: 0;
		background: var(--card);
	}
	.readonly {
		background: var(--well);
	}
	.gutter {
		flex: none;
		/* Room for the widest line number plus padding; grows with the file. */
		width: calc(max(var(--digits), 2) * 1ch + 28px);
		overflow: hidden;
		/* Extra room at the bottom for the editor's horizontal scrollbar, so the last numbers
		   can still scroll into line with their rows. */
		padding: var(--pad-y) 0 calc(var(--pad-y) + 24px);
		border-right: 1px solid var(--line);
		color: var(--faint);
		text-align: right;
		user-select: none;
	}
	.gutter span {
		display: block;
		padding-right: 12px;
	}
	.gutter span.err {
		background: color-mix(in srgb, #e5484d 14%, transparent);
		color: #e5484d;
		font-weight: 600;
	}
	.body {
		position: relative;
		flex: 1;
		min-width: 0;
	}
	.marks,
	.layer,
	textarea {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		padding: var(--pad-y) var(--pad-x);
		border: 0;
		font: inherit;
		letter-spacing: inherit;
		tab-size: 2;
		white-space: pre;
		overflow: auto;
		/* Same text width in both layers whether or not a scrollbar shows. */
		scrollbar-gutter: stable;
	}
	.wrap .marks,
	.wrap .layer,
	.wrap textarea {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.layer {
		overflow: hidden;
		pointer-events: none;
		color: var(--text);
		background: transparent;
	}
	/* Same text as the editor, invisible, with the matches painted behind the highlighted layer. */
	.marks {
		overflow: hidden;
		pointer-events: none;
		color: transparent;
		background: transparent;
	}
	.marks :global(mark) {
		border-radius: 2px;
		background: color-mix(in srgb, #f5b400 32%, transparent);
		color: transparent;
	}
	.marks :global(mark.on) {
		background: color-mix(in srgb, #f59e00 70%, transparent);
		box-shadow: 0 0 0 1px #d98a00;
	}
	.find {
		position: absolute;
		top: 8px;
		right: 22px;
		z-index: 2;
		display: flex;
		align-items: center;
		gap: 2px;
		padding: 4px;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--card);
		box-shadow: 0 8px 24px -12px rgb(0 0 0 / 0.3);
		font-family: var(--font-sans);
	}
	.find input {
		width: 200px;
		height: 28px;
		padding: 0 8px;
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		background: var(--well);
		font: inherit;
		font-size: 13px;
		color: var(--text);
	}
	.find input:focus {
		outline: 2px solid var(--accent);
		outline-offset: -1px;
	}
	.count {
		min-width: 74px;
		padding: 0 6px;
		font-size: 12px;
		color: var(--muted);
		text-align: center;
		white-space: nowrap;
	}
	.find button {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		padding: 0;
		border: 0;
		border-radius: var(--radius-sm);
		background: transparent;
		color: var(--text);
		cursor: pointer;
	}
	.find button:hover:not(:disabled) {
		background: var(--hover-soft);
	}
	.find button:disabled {
		color: var(--faint);
		cursor: default;
	}
	.find svg {
		width: 15px;
		height: 15px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	textarea {
		resize: none;
		color: transparent;
		caret-color: var(--text);
		background: transparent;
		outline: none;
	}
	textarea::placeholder {
		color: var(--faint);
		opacity: 1;
	}
	textarea::selection {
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
