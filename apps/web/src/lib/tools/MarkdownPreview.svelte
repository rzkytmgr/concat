<script lang="ts">
	import { Marked } from 'marked';
	import DOMPurify from 'dompurify';
	import CodeEditor from '#lib/components/CodeEditor.svelte';
	import CodeView from '#lib/components/CodeView.svelte';
	import CopyButton from '#lib/components/CopyButton.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { download } from '#lib/download.js';
	import { escapeHtml, hasLang, highlight } from '#lib/highlight.js';

	let input = $state('');
	let view = $state<'preview' | 'html'>('preview');
	let remoteImages = $state(false);
	let breaks = $state(false);

	const md = $derived.by(() => {
		const m = new Marked({ gfm: true, breaks });
		m.use({
			renderer: {
				code({ text, lang }) {
					const l = (lang ?? '').trim().split(/\s+/)[0].toLowerCase();
					const body = l && hasLang(l) ? highlight(text, l) : escapeHtml(text);
					return `<pre><code${l ? ` class="language-${escapeHtml(l)}"` : ''}>${body}</code></pre>\n`;
				}
			}
		});
		return m;
	});

	const raw = $derived(input ? (md.parse(input, { async: false }) as string) : '');

	function clean(html: string, allowRemote: boolean, forPreview: boolean): string {
		if (typeof window === 'undefined') return '';
		const purify = DOMPurify(window);
		purify.addHook('afterSanitizeAttributes', (node) => {
			if (node.tagName === 'A') {
				node.setAttribute('rel', 'noopener noreferrer');
				if (forPreview) node.setAttribute('target', '_blank');
			}
			if (forPreview && node.tagName === 'IMG') {
				const src = node.getAttribute('src') ?? '';
				node.setAttribute('referrerpolicy', 'no-referrer');
				if (!allowRemote && /^(https?:)?\/\//i.test(src)) {
					node.removeAttribute('src');
					node.setAttribute('data-blocked', src);
					node.setAttribute('title', `Not loaded: ${src}`);
				}
			}
			if (forPreview && node.tagName === 'INPUT') node.setAttribute('disabled', '');
		});
		return purify.sanitize(html);
	}

	const preview = $derived(clean(raw, remoteImages, true));
	const exportHtml = $derived(clean(raw, true, false).trim());
	const blocked = $derived((preview.match(/data-blocked=/g) ?? []).length);

	const page = $derived(
		`<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${escapeHtml((input.match(/^#\s+(.+)$/m)?.[1] ?? 'Document').trim())}</title>\n</head>\n<body>\n${exportHtml}\n</body>\n</html>\n`
	);

	const words = $derived(input.trim() ? input.trim().split(/\s+/).length : 0);
</script>

<div class="io">
	<div class="card">
		<div class="card-head">
			<label class="card-title" for="md-src">Markdown</label>
			<span class="hint">{words.toLocaleString()} {words === 1 ? 'word' : 'words'}</span>
			<div class="card-actions">
				<button type="button" class="btn quiet" onclick={() => (input = '')} disabled={!input}>Clear</button>
			</div>
		</div>
		<CodeEditor
			id="md-src"
			lang="markdown"
			bind:value={input}
			placeholder={'# Title\n\nSome **bold** text, a [link](https://example.com) and a list:\n\n- [x] done\n- [ ] to do\n\n| Name | Role |\n| --- | --- |\n| Ada | Engineer |'}
		/>
	</div>

	<section class="card out" aria-label="Result">
		<div class="card-head">
			<Segmented
				label="Show"
				size="sm"
				bind:value={view}
				options={[
					{ value: 'preview', label: 'Preview' },
					{ value: 'html', label: 'HTML' }
				]}
			/>
			<div class="card-actions">
				<button type="button" class="btn quiet" onclick={() => download('document.html', page, 'text/html')} disabled={!exportHtml}>
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" /></svg>
					Download
				</button>
				<CopyButton value={exportHtml} label="Copy HTML" />
			</div>
		</div>
		{#if view === 'preview'}
			<div class="md">
				{#if preview}
					{@html preview}
				{:else}
					<p class="ph">The rendered page appears here.</p>
				{/if}
			</div>
		{:else}
			<CodeView value={exportHtml} lang="html" label="Generated HTML" placeholder="The HTML appears here" />
		{/if}
	</section>
</div>

<div class="bar">
	<label class="switch"><input type="checkbox" bind:checked={breaks} /> Treat single line breaks as breaks</label>
	<label class="switch"><input type="checkbox" bind:checked={remoteImages} /> Load images from other sites</label>
	{#if blocked && !remoteImages}<span class="blocked">{blocked} {blocked === 1 ? 'image' : 'images'} not loaded</span>{/if}
</div>

<div class="notes">
	<p>
		This follows GitHub Flavored Markdown: tables, task lists, strikethrough with <code>~~</code>, autolinks and fenced code
		blocks, which are colored when the language is one this site knows (json, html, css, js, sql, yaml and a few more).
		Raw HTML inside the Markdown is allowed but cleaned with DOMPurify, so scripts and event handlers are removed.
	</p>
	<p>
		Images from other sites aren’t loaded until you allow it, since fetching them would tell those sites you opened this
		page. The copied HTML keeps the image links either way. “Download” wraps the HTML in a minimal page with no styles.
	</p>
</div>

<style>
	.io {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: stretch;
	}
	.io > .card {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.io :global(.code-edit textarea) {
		min-height: 520px;
	}
	.out :global(pre.code) {
		flex: 1;
	}
	.md {
		flex: 1;
		padding: 20px 28px 28px;
		overflow: auto;
		max-height: 75vh;
		font-size: 15px;
		line-height: 1.65;
		overflow-wrap: anywhere;
	}
	.ph {
		color: var(--faint);
	}
	.md :global(> :first-child) {
		margin-top: 0;
	}
	.md :global(h1),
	.md :global(h2),
	.md :global(h3),
	.md :global(h4) {
		margin: 1.4em 0 0.5em;
		line-height: 1.25;
	}
	.md :global(h1) {
		font-size: 1.8em;
		padding-bottom: 0.25em;
		border-bottom: 1px solid var(--line);
	}
	.md :global(h2) {
		font-size: 1.4em;
		padding-bottom: 0.2em;
		border-bottom: 1px solid var(--line);
	}
	.md :global(h3) {
		font-size: 1.15em;
	}
	.md :global(p),
	.md :global(ul),
	.md :global(ol),
	.md :global(blockquote),
	.md :global(table),
	.md :global(pre) {
		margin: 0 0 1em;
	}
	.md :global(a) {
		color: var(--accent);
	}
	.md :global(code) {
		padding: 0.1em 0.35em;
		border-radius: 4px;
		background: var(--well);
		font-family: var(--font-mono);
		font-size: 0.88em;
	}
	.md :global(pre) {
		padding: 14px 16px;
		border-radius: var(--radius-sm);
		background: var(--well);
		overflow: auto;
	}
	.md :global(pre code) {
		padding: 0;
		background: none;
		font-size: 13.5px;
	}
	.md :global(blockquote) {
		padding: 0 1em;
		border-left: 3px solid var(--line);
		color: var(--muted);
	}
	.md :global(table) {
		border-collapse: collapse;
		display: block;
		overflow-x: auto;
	}
	.md :global(th),
	.md :global(td) {
		padding: 6px 12px;
		border: 1px solid var(--line);
	}
	.md :global(th) {
		background: var(--well);
	}
	.md :global(img) {
		max-width: 100%;
	}
	.md :global(img[data-blocked]) {
		display: inline-block;
		min-width: 120px;
		min-height: 40px;
		border: 1px dashed var(--line);
		border-radius: 4px;
	}
	.md :global(hr) {
		border: 0;
		border-top: 1px solid var(--line);
		margin: 1.5em 0;
	}
	.md :global(li:has(> input[type='checkbox'])) {
		list-style: none;
		margin-left: -1.3em;
	}
	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 24px;
		margin-top: 16px;
	}
	.blocked {
		font-size: 13px;
		color: var(--faint);
	}
	@media (max-width: 1100px) {
		.io {
			grid-template-columns: 1fr;
		}
	}
</style>
