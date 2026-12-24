<script lang="ts">
	import { minifyHtml, utf8Encode } from '@concat/core';
	import { formatBytes } from '#lib/image/client.js';
	import beautify from 'js-beautify';
	import Workspace from '#lib/components/Workspace.svelte';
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
	// Opening a file picks the language from its extension.
	function onfile(name: string) {
		const ext = name.split('.').pop()?.toLowerCase();
		if (ext === 'html' || ext === 'htm') lang = 'html';
		else if (ext === 'css') lang = 'css';
		else if (ext === 'js' || ext === 'mjs' || ext === 'cjs') lang = 'js';
	}

	const SAMPLES: Record<Lang, string> = {
		html: '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>concat</title><link rel="stylesheet" href="site.css"></head><body><header class="top"><h1>Tools</h1><nav><a href="/">Home</a> <a href="/tools/">All tools</a></nav></header><main><ul class="grid"><li><a href="/tools/json-format/">JSON formatter</a></li><li><a href="/tools/base64/">Base64</a></li></ul></main></body></html>',
		css: ':root{--accent:#1f6feb;--line:#e4e4e4}body{margin:0;font:15px/1.6 system-ui,sans-serif;color:#111}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}.card{border:1px solid var(--line);border-radius:14px;padding:16px}.card:hover{border-color:#c2c2c2;box-shadow:0 6px 18px -10px rgba(0,0,0,.25)}@media (max-width:640px){.grid{grid-template-columns:1fr}}',
		js: "export function debounce(fn,wait=200){let timer;return function(...args){clearTimeout(timer);timer=setTimeout(()=>fn.apply(this,args),wait)}}const search=document.querySelector('input[type=search]');search?.addEventListener('input',debounce(e=>{const q=e.target.value.trim().toLowerCase();for(const card of document.querySelectorAll('.card')){card.hidden=q&&!card.textContent.toLowerCase().includes(q)}},150));"
	};

	const saving = $derived(
		output && before ? `${formatBytes(before)} → ${formatBytes(after)} (${after <= before ? '−' : '+'}${Math.abs(Math.round((1 - after / before) * 100))}%)` : ''
	);
</script>

<Workspace
	id="cf"
	name="HTML, CSS and JS formatter"
	bind:input
	result={{ output, error }}
	{busy}
	inputLang={LANG[lang]}
	outputLang={LANG[lang]}
	inputLabel={NAME[lang]}
	outputLabel={mode === 'beautify' ? 'Beautified' : 'Minified'}
	accept=".html,.htm,.css,.js,.mjs,.cjs,text/html,text/css,text/javascript,text/plain"
	ext={EXT[lang]}
	mime={MIME[lang]}
	saveName={(base) => `${base}.${mode === 'minify' ? 'min' : 'formatted'}.${EXT[lang]}`}
	{onfile}
	sample={SAMPLES[lang]}
	okLabel={mode === 'beautify' ? 'Beautified' : 'Minified'}
	errorLabel="Could not read this {NAME[lang]}"
	extra={mode === 'minify' ? saving : ''}
	placeholder="Paste {NAME[lang]} here, drop a file, or press Ctrl+O to open one"
	outputPlaceholder="The {mode === 'beautify' ? 'beautified' : 'minified'} {NAME[lang]} appears here as you type"
>
	{#snippet options()}
		<span class="opt-label" aria-hidden="true">Language</span>
		<Segmented
			label="Language"
			size="sm"
			bind:value={lang}
			options={[
				{ value: 'html', label: 'HTML' },
				{ value: 'css', label: 'CSS' },
				{ value: 'js', label: 'JavaScript' }
			]}
		/>
		<Segmented
			label="Action"
			size="sm"
			bind:value={mode}
			options={[
				{ value: 'beautify', label: 'Beautify' },
				{ value: 'minify', label: 'Minify' }
			]}
		/>
		{#if mode === 'beautify'}
			<span class="opt-label" aria-hidden="true">Indent</span>
			<Segmented
				label="Indent"
				size="sm"
				bind:value={indent}
				options={[
					{ value: '2', label: '2' },
					{ value: '4', label: '4' },
					{ value: 'tab', label: 'Tab' }
				]}
			/>
		{/if}
	{/snippet}
	{#snippet notes()}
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
	{/snippet}
</Workspace>
