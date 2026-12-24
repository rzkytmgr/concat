<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import LineEditor from './LineEditor.svelte';
	import type { CodeLang } from '#lib/highlight.js';

	// The full-window editor layout shared by the workspace tools (see workspaceTools in
	// site.ts): a menu bar with file actions and the tool's own options, input and output
	// side by side with line numbers and find, and a status bar. Output is live, as `transform`
	// returns it; a thrown error shows instead, and "line N, column M" in its message marks
	// the line in the input. Tools that work asynchronously pass `result` (and `busy`) instead
	// of `transform`.
	type Result = { output: string; error: string };

	let {
		id,
		name,
		transform,
		result: given,
		busy = false,
		input = $bindable(''),
		inputLang = 'plain',
		outputLang = 'plain',
		inputLabel = 'Input',
		outputLabel = 'Output',
		placeholder = 'Paste text here, drop a file, or press Ctrl+O to open one',
		outputPlaceholder = 'The result appears here as you type',
		accept = 'text/plain',
		ext = 'txt',
		mime = 'text/plain',
		saveName,
		saveText,
		wrapLines = false,
		sample,
		onsample,
		inputRender,
		okLabel = 'Done',
		idleLabel = 'Waiting for input',
		errorLabel = 'Could not process',
		note = '',
		extra = '',
		onfile,
		options,
		toolbar,
		inputTools,
		outputTools,
		outputBody,
		notes
	}: {
		id: string;
		/** Tool name, for the menu bar's accessible label. */
		name: string;
		transform?: (input: string) => string;
		/** The output computed by the tool itself, for async tools; replaces `transform`. */
		result?: Result;
		/** Shows "Working…" in the status bar while an async tool runs. */
		busy?: boolean;
		input?: string;
		inputLang?: CodeLang;
		outputLang?: CodeLang;
		inputLabel?: string;
		outputLabel?: string;
		placeholder?: string;
		outputPlaceholder?: string;
		/** File types for Open, as for <input type="file" accept>. */
		accept?: string;
		/** Extension used by Save. */
		ext?: string;
		mime?: string;
		/** Save's file name from the opened file's name without extension (or "data"). */
		saveName?: (base: string) => string;
		/** What Save writes, from the output (default: the output itself). */
		saveText?: (output: string) => string;
		/** Whether Wrap lines starts on, e.g. for prose. */
		wrapLines?: boolean;
		/** Text for the Sample button; no button without it. */
		sample?: string;
		/** Called after Sample fills the input, e.g. to set a matching pattern. */
		onsample?: () => void;
		/** Custom HTML for the input's text layer (see LineEditor's render). */
		inputRender?: (value: string) => string;
		/** Status bar text when the output is fine, e.g. "Valid JSON". */
		okLabel?: string;
		/** Status bar text when there is no output and no error. */
		idleLabel?: string;
		errorLabel?: string;
		/** A short message for the status bar, e.g. after copying something. */
		note?: string;
		/** Extra status bar text after the counts, e.g. a size saving. */
		extra?: string;
		/** Called with a file's name when one is opened or dropped, e.g. to pick a language. */
		onfile?: (name: string) => void;
		/** The tool's own controls, on the right of the menu bar. */
		options?: Snippet;
		/** A full-width row under the menu bar, e.g. a pattern field. */
		toolbar?: Snippet;
		/** Extra controls in the input pane's header, after the file name. */
		inputTools?: Snippet;
		/** Replaces the output pane's header actions (default: "Use as input"). */
		outputTools?: Snippet<[{ result: Result; useOutput: () => void }]>;
		/** Replaces the output editor, e.g. with a tree or a preview. */
		outputBody?: Snippet<[{ output: string }]>;
		/** Notes shown under the workspace at reading width. */
		notes?: Snippet;
	} = $props();

	let wrap = $state(untrack(() => wrapLines));
	let fileName = $state<string>();
	let dragging = $state(false);
	let copied = $state(false);
	let copyTimer: ReturnType<typeof setTimeout> | undefined;

	let picker: HTMLInputElement;
	let inputArea = $state<HTMLTextAreaElement>();
	let inputEditor = $state<ReturnType<typeof LineEditor>>();

	const result: Result = $derived.by(() => {
		if (given) return given;
		if (!input.trim() || !transform) return { output: '', error: '' };
		try {
			return { output: transform(input), error: '' };
		} catch (e) {
			return { output: '', error: (e as Error).message };
		}
	});
	const errorAt = $derived.by(() => {
		const m = /line (\d+),? column (\d+)/i.exec(result.error);
		return m ? { line: Number(m[1]), col: Number(m[2]) } : undefined;
	});

	const bytes = (s: string) => new TextEncoder().encode(s).length;
	const size = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(2)} MB`);
	const lines = (s: string) => (s ? s.split('\n').length : 0);
	const stats = (s: string) => `${lines(s).toLocaleString()} ${lines(s) === 1 ? 'line' : 'lines'} · ${size(bytes(s))}`;

	async function load(file: File) {
		input = await file.text();
		fileName = file.name;
		onfile?.(file.name);
	}
	function onpick(e: Event) {
		const file = (e.currentTarget as HTMLInputElement).files?.[0];
		if (file) load(file);
		(e.currentTarget as HTMLInputElement).value = '';
	}
	function ondrop(e: DragEvent) {
		e.preventDefault();
		dragging = false;
		const file = e.dataTransfer?.files[0];
		if (file) load(file);
	}

	function save() {
		if (!result.output) return;
		const base = fileName?.replace(/\.[^.]+$/, '') ?? 'data';
		const file = saveName ? saveName(base) : `${base}.formatted.${ext}`;
		const url = URL.createObjectURL(new Blob([saveText ? saveText(result.output) : result.output], { type: mime }));
		const a = Object.assign(document.createElement('a'), { href: url, download: file });
		a.click();
		URL.revokeObjectURL(url);
	}
	async function copy() {
		if (!result.output) return;
		try {
			await navigator.clipboard.writeText(result.output);
			copied = true;
			clearTimeout(copyTimer);
			copyTimer = setTimeout(() => (copied = false), 1400);
		} catch {
			copied = false;
		}
	}
	function clear() {
		input = '';
		fileName = undefined;
		inputArea?.focus();
	}
	function useOutput() {
		if (result.output) input = result.output;
	}
	function loadSample() {
		if (!sample) return;
		fileName = undefined;
		input = sample;
		onsample?.();
	}
	// Put the caret on the error so it can be fixed straight away.
	function jumpToError() {
		if (!errorAt || !inputArea) return;
		const offset = input.split('\n').slice(0, errorAt.line - 1).join('\n').length + (errorAt.line > 1 ? 1 : 0) + errorAt.col - 1;
		inputArea.focus();
		inputArea.setSelectionRange(offset, offset + 1);
	}

	function onkeydown(e: KeyboardEvent) {
		if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
		const key = e.key.toLowerCase();
		if (key === 'o') {
			e.preventDefault();
			picker.click();
		} else if (key === 's') {
			e.preventDefault();
			save();
		}
	}
</script>

<svelte:window {onkeydown} />

<div class="ws">
	<div class="ws-menubar" role="toolbar" aria-label={name}>
		<div class="ws-group">
			<button type="button" class="ws-mb" onclick={() => picker.click()} title="Open a file (Ctrl+O)">
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4.5v8a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-6a1 1 0 0 0-1-1H8L6.5 3.5h-3a1 1 0 0 0-1 1z" /></svg>
				Open
			</button>
			<button type="button" class="ws-mb" onclick={save} disabled={!result.output} title="Download the result (Ctrl+S)">
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" /></svg>
				Save
			</button>
			<button type="button" class="ws-mb" onclick={copy} disabled={!result.output} title="Copy the result">
				{#if copied}
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" /></svg>
				{:else}
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 5.5V3.5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M3.5 5.5h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1z" /></svg>
				{/if}
				<span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
			</button>
			<span class="ws-sep" aria-hidden="true"></span>
			<button type="button" class="ws-mb" onclick={() => inputEditor?.openFind()} title="Find in the input (Ctrl+F in either editor)">
				<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5 14 14" /></svg>
				Find
			</button>
			<span class="ws-sep" aria-hidden="true"></span>
			{#if sample}<button type="button" class="ws-mb" onclick={loadSample} title="Load a small example">Sample</button>{/if}
			<button type="button" class="ws-mb" onclick={clear} disabled={!input}>Clear</button>
			<input bind:this={picker} type="file" {accept} hidden onchange={onpick} />
		</div>

		<div class="ws-group ws-options">
			{@render options?.()}
			<label class="switch"><input type="checkbox" bind:checked={wrap} /> Wrap lines</label>
		</div>
	</div>

	{#if toolbar}
		<div class="ws-toolbar">{@render toolbar()}</div>
	{/if}

	<div class="panes">
		<section
			class="ws-pane"
			class:dragging
			aria-labelledby="{id}-in-label"
			ondragover={(e) => {
				e.preventDefault();
				dragging = true;
			}}
			ondragleave={() => (dragging = false)}
			{ondrop}
		>
			<div class="ws-pane-head">
				<label class="ws-label" id="{id}-in-label" for="{id}-in">{inputLabel}</label>
				{#if fileName}<span class="ws-file" title={fileName}>{fileName}</span>{/if}
				{@render inputTools?.()}
			</div>
			<LineEditor
				bind:this={inputEditor}
				id="{id}-in"
				lang={inputLang}
				bind:value={input}
				bind:textarea={inputArea}
				{wrap}
				errorLine={errorAt?.line}
				render={inputRender}
				{placeholder}
			/>
			{#if dragging}
				<div class="ws-drop" aria-hidden="true">Drop a file to open it</div>
			{/if}
		</section>

		<section class="ws-pane" aria-labelledby="{id}-out-label">
			<div class="ws-pane-head">
				<label class="ws-label" id="{id}-out-label" for={outputBody ? undefined : `${id}-out`}>{outputLabel}</label>
				{#if outputTools}
					{@render outputTools({ result, useOutput })}
				{:else}
					<button type="button" class="link push" onclick={useOutput} disabled={!result.output || result.output === input} title="Replace the input with this result">
						Use as input
					</button>
				{/if}
			</div>
			{#if result.error}
				<div class="error" role="alert">
					<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 5v3.5M8 11h.01" /></svg>
					<div>
						<p>{result.error}</p>
						{#if errorAt}<button type="button" class="link" onclick={jumpToError}>Go to line {errorAt.line}</button>{/if}
					</div>
				</div>
			{:else if outputBody}
				{@render outputBody({ output: result.output })}
			{:else}
				<LineEditor id="{id}-out" lang={outputLang} value={result.output} readonly {wrap} label={outputLabel} placeholder={outputPlaceholder} />
			{/if}
		</section>
	</div>

	<footer class="ws-status">
		<span class="ws-state" class:ok={!!result.output} class:bad={!!result.error}>
			<span class="ws-dot" aria-hidden="true"></span>
			{#if busy}
				Working…
			{:else if result.error}
				{errorLabel}{errorAt ? ` · line ${errorAt.line}, column ${errorAt.col}` : ''}
			{:else if result.output}
				{okLabel}
			{:else}
				{idleLabel}
			{/if}
		</span>
		<span class="ws-counts">
			<span>In: {stats(input)}</span>
			{#if result.output}<span>Out: {stats(result.output)}</span>{/if}
		</span>
		{#if extra}<span class="ws-extra">{extra}</span>{/if}
		{#if note}<span class="ws-note" aria-live="polite">{note}</span>{/if}
		<span class="ws-local">Runs in this tab · nothing is uploaded</span>
	</footer>
</div>

{#if notes}
	<div class="ws-notes">
		<div class="notes">{@render notes()}</div>
	</div>
{/if}

<style>
	.error .link:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	/* Not .toolbar: that global class in app.css is a flex row with a bottom margin. */
	.ws-toolbar {
		flex: none;
		border-bottom: 1px solid var(--line);
	}
	.panes {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		flex: 1;
		min-height: 0;
	}
	.error .link {
		padding: 2px 4px;
		border: 0;
		border-radius: 4px;
		background: none;
		font: inherit;
		color: var(--muted);
		cursor: pointer;
	}
	.error .link:hover:not(:disabled) {
		color: var(--text);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.error {
		display: flex;
		align-items: flex-start;
		gap: 10px;
		margin: 16px;
		padding: 12px 14px;
		border: 1px solid color-mix(in srgb, #e5484d 35%, transparent);
		border-radius: var(--radius);
		background: color-mix(in srgb, #e5484d 8%, transparent);
		font-size: 13.5px;
		line-height: 1.5;
	}
	.error p {
		margin: 0;
	}
	.error .link {
		margin: 4px 0 0 -4px;
		color: #e5484d;
	}
	.error svg {
		flex: none;
		width: 16px;
		height: 16px;
		margin-top: 2px;
		fill: none;
		stroke: #e5484d;
		stroke-width: 1.6;
		stroke-linecap: round;
	}
	@media (max-width: 960px) {
		.panes {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: minmax(0, 1fr) minmax(0, 1fr);
		}
	}
</style>
