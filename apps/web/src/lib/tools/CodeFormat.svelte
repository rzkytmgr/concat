<script lang="ts">
	import { minifyHtml, utf8Encode } from '@concat/core';
	import { formatBytes } from '#lib/image/client.js';
	import beautify from 'js-beautify';
	import CodeEditor from '#lib/components/CodeEditor.svelte';
	import OutputCard from '#lib/components/OutputCard.svelte';
	import Segmented from '#lib/components/Segmented.svelte';

	type Lang = 'html' | 'css' | 'js';
	let lang = $state<Lang>('html');
	let mode = $state<'beautify' | 'minify'>('beautify');
	let indent = $state<'2' | '4' | 'tab'>('2');
	let input = $state('');
	let output = $state('');
	let error = $state('');
	let busy = $state(false);
	let ticket = 0;

	const LANG: Record<Lang, 'html' | 'css' | 'javascript'> = { html: 'html', css: 'css', js: 'javascript' };
	const EXT: Record<Lang, string> = { html: 'html', css: 'css', js: 'js' };
	const MIME: Record<Lang, string> = { html: 'text/html', css: 'text/css', js: 'text/javascript' };
	const NAME: Record<Lang, string> = { html: 'HTML', css: 'CSS', js: 'JavaScript' };

	async function run(text: string, l: Lang, m: 'beautify' | 'minify', ind: string): Promise<string> {
		if (m === 'beautify') {
			const opts = { indent_size: ind === '4' ? 4 : 2, indent_char: ind === 'tab' ? '\t' : ' ', indent_with_tabs: ind === 'tab', end_with_newline: false, preserve_newlines: true, max_preserve_newlines: 2 };
			if (l === 'html') return beautify.html(text, { ...opts, wrap_line_length: 0, indent_inner_html: true, extra_liners: [] });
			if (l === 'css') return beautify.css(text, opts);
			return beautify.js(text, opts);
		}
		if (l === 'html') return minifyHtml(text);
		if (l === 'css') {
			const { minify } = await import('csso');
			return minify(text).css;
		}
		const { minify } = await import('terser');
		const r = await minify(text, { compress: true, mangle: true, format: { comments: /^!|@license|@preserve/ } });
		return r.code ?? '';
	}

	$effect(() => {
		const text = input;
		const l = lang;
		const m = mode;
		const ind = indent;
		const mine = ++ticket;
		if (!text.trim()) {
			output = '';
			error = '';
			return;
		}
		busy = true;
		const timer = setTimeout(async () => {
			try {
				const out = await run(text, l, m, ind);
				if (mine !== ticket) return;
				output = out;
				error = '';
			} catch (e) {
				if (mine !== ticket) return;
				const err = e as Error & { line?: number; col?: number };
				output = '';
				error = `${err.message.split('\n')[0]}${err.line ? ` (line ${err.line}${err.col !== undefined ? `, column ${err.col + 1}` : ''})` : ''}`;
			} finally {
				if (mine === ticket) busy = false;
			}
		}, m === 'minify' ? 200 : 80);
		return () => clearTimeout(timer);
	});

	const before = $derived(utf8Encode(input).length);
	const after = $derived(utf8Encode(output).length);
	const saving = $derived(
		output && before ? `${formatBytes(before)} → ${formatBytes(after)} (${after <= before ? '−' : '+'}${Math.abs(Math.round((1 - after / before) * 100))}%)` : ''
	);
</script>

<div class="opts">
	<div class="field">
		<span class="field-label">Language</span>
		<Segmented
			label="Language"
			bind:value={lang}
			options={[
				{ value: 'html', label: 'HTML' },
				{ value: 'css', label: 'CSS' },
				{ value: 'js', label: 'JavaScript' }
			]}
		/>
	</div>
	<div class="field">
		<span class="field-label">Action</span>
		<Segmented
			label="Action"
			bind:value={mode}
			options={[
				{ value: 'beautify', label: 'Beautify' },
				{ value: 'minify', label: 'Minify' }
			]}
		/>
	</div>
	{#if mode === 'beautify'}
		<div class="field">
			<span class="field-label">Indent</span>
			<Segmented
				label="Indent"
				bind:value={indent}
				options={[
					{ value: '2', label: '2 spaces' },
					{ value: '4', label: '4 spaces' },
					{ value: 'tab', label: 'Tab' }
				]}
			/>
		</div>
	{/if}
</div>

<div class="io">
	<div class="card">
		<div class="card-head">
			<label class="card-title" for="cf-in">{NAME[lang]}</label>
			<div class="card-actions">
				<button type="button" class="btn quiet" onclick={() => (input = '')} disabled={!input}>Clear</button>
			</div>
		</div>
		<CodeEditor id="cf-in" lang={LANG[lang]} bind:value={input} placeholder="Paste {NAME[lang]} here" />
	</div>
	<OutputCard
		id="cf-out"
		title={mode === 'beautify' ? 'Beautified' : 'Minified'}
		lang={LANG[lang]}
		value={output}
		{error}
		hint={busy ? 'Working…' : saving}
		filename="{mode === 'minify' ? 'min' : 'formatted'}.{EXT[lang]}"
		mime={MIME[lang]}
		rows={20}
		placeholder="The result appears here"
	/>
</div>

<div class="notes">
	<p>
		Beautifying uses js-beautify and only changes whitespace. Minifying JavaScript uses Terser, which also renames local
		variables and drops dead code, so the output behaves the same but is not meant to be read. Comments starting with
		<code>/*!</code> or containing <code>@license</code> are kept. CSS is minified with CSSO, which merges duplicate rules
		and shortens colors and values.
	</p>
	<p>
		HTML minifying is deliberately cautious: it removes comments and collapses whitespace, but keeps single spaces between
		inline elements (they show up on the page) and leaves <code>&lt;pre&gt;</code>, <code>&lt;textarea&gt;</code>,
		<code>&lt;script&gt;</code> and <code>&lt;style&gt;</code> untouched. A syntax error in JavaScript is reported with its
		line instead of producing broken output.
	</p>
</div>

<style>
	.opts {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 14px 28px;
		margin-bottom: 20px;
	}
	.io {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: stretch;
	}
	.io > :global(.card) {
		display: flex;
		flex-direction: column;
	}
	.io :global(.code-edit textarea) {
		min-height: 480px;
	}
	@media (max-width: 1100px) {
		.io {
			grid-template-columns: 1fr;
		}
	}
</style>
