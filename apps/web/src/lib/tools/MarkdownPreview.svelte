<script lang="ts">
	import { Marked } from 'marked';
	import DOMPurify from 'dompurify';
	import Workspace from '#lib/components/Workspace.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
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

	const SAMPLE = `# Release notes

Version **0.2** moves the text tools into a full-width editor. Everything still runs in the browser, and nothing is uploaded.

## What changed

- [x] Open and save files from the menu bar
- [x] Find with \`Ctrl+F\` in either pane
- [ ] Dark theme screenshots

| Tool | Input | Output |
| --- | --- | --- |
| JSON formatter | JSON | JSON or tree |
| Markdown preview | Markdown | Page or HTML |

> Images from other sites stay blocked until you allow them.

\`\`\`js
const html = marked.parse(source);
\`\`\`

See the [project on GitHub](https://github.com) for the full list.
`;

	const words = $derived(input.trim() ? input.trim().split(/\s+/).length : 0);
</script>

<Workspace
	id="md"
	name="Markdown preview"
	bind:input
	result={{ output: exportHtml, error: '' }}
	inputLang="markdown"
	outputLang="html"
	inputLabel="Markdown"
	outputLabel="Output"
	accept=".md,.markdown,.mdown,.txt,text/markdown,text/plain"
	ext="html"
	mime="text/html"
	saveName={(base) => `${base}.html`}
	saveText={() => page}
	wrapLines
	sample={SAMPLE}
	okLabel="Rendered · {words.toLocaleString()} {words === 1 ? 'word' : 'words'}"
	extra={blocked && !remoteImages ? `${blocked} ${blocked === 1 ? 'image' : 'images'} not loaded` : ''}
	placeholder="Write or paste Markdown here, drop a .md file, or press Ctrl+O to open one"
	outputPlaceholder="The generated HTML appears here as you type"
	outputBody={view === 'preview' ? previewBody : undefined}
>
	{#snippet options()}
		<label class="switch" title="Treat single line breaks as line breaks, like GitHub comments"><input type="checkbox" bind:checked={breaks} /> Line breaks</label>
		<label class="switch" title="Load images from other sites (they would see that you opened this page)"><input type="checkbox" bind:checked={remoteImages} /> Remote images</label>
	{/snippet}

	{#snippet outputTools()}
		<Segmented
			label="Show"
			size="sm"
			bind:value={view}
			options={[
				{ value: 'preview', label: 'Preview' },
				{ value: 'html', label: 'HTML' }
			]}
		/>
	{/snippet}

	{#snippet notes()}
		<p>
			This follows GitHub Flavored Markdown: tables, task lists, strikethrough with <code>~~</code>, autolinks and fenced code
			blocks, which are colored when the language is one this site knows (json, html, css, js, sql, yaml and a few more).
			Raw HTML inside the Markdown is allowed but cleaned with DOMPurify, so scripts and event handlers are removed.
		</p>
		<p>
			Images from other sites aren’t loaded until you allow it, since fetching them would tell those sites you opened this
			page. The copied HTML keeps the image links either way. Copy gives the HTML fragment; Save wraps it in a minimal page
			with no styles.
		</p>
	{/snippet}
</Workspace>

{#snippet previewBody()}
	<div class="md" role="region" aria-label="Rendered preview">
		<div class="md-body">
			{#if preview}
				{@html preview}
			{:else}
				<p class="ph">The rendered page appears here as you type.</p>
			{/if}
		</div>
	</div>
{/snippet}

<style>
	.md {
		flex: 1;
		min-height: 0;
		padding: 24px 32px 40px;
		overflow: auto;
		background: var(--card);
		font-size: 15px;
		line-height: 1.65;
		overflow-wrap: anywhere;
	}
	.ph {
		color: var(--faint);
	}
	.md-body {
		max-width: 820px;
	}
	.md-body > :global(:first-child) {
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
</style>
