<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import LineEditor from '#lib/components/LineEditor.svelte';
	import type { CodeLang } from '#lib/highlight.js';

	// The full-window layout for generators (see workspaceTools in site.ts): settings in a side
	// panel on the left, the generated file filling the rest as a read-only editor, a menu bar
	// with Save, Copy and Find, and a status bar. The tool owns the settings and the text; this
	// owns saving, copying and the frame.
	let {
		id,
		name,
		output,
		lang = 'plain',
		fileName,
		mime = 'text/plain',
		outputLabel = 'Output',
		placeholder = '',
		okLabel,
		idleLabel = 'Nothing to generate yet',
		wrapLines = false,
		sideWidth = 300,
		sideLabel = 'Settings',
		actions,
		options,
		side,
		outputTools,
		outputFoot,
		outputBody,
		showBody = false,
		status,
		notes
	}: {
		id: string;
		/** Tool name, for the menu bar's accessible label. */
		name: string;
		/** The generated text; empty means there is nothing to save yet. */
		output: string;
		lang?: CodeLang;
		/** Name Save downloads as, also shown over the output. */
		fileName: string;
		mime?: string;
		outputLabel?: string;
		/** Shown in the empty output. */
		placeholder?: string;
		/** The status text when there is output, e.g. "3 templates · 42 patterns". */
		okLabel?: string;
		idleLabel?: string;
		/** Initial state of Wrap lines. */
		wrapLines?: boolean;
		sideWidth?: number;
		sideLabel?: string;
		/** Buttons before Save in the menu bar, e.g. "New rows". Use class="ws-mb". */
		actions?: Snippet;
		/** The tool's own controls, on the right of the menu bar before Wrap lines. */
		options?: Snippet;
		/** The settings panel; without it the output takes the full width. Use .side-section blocks, or .ws-side-head/.ws-side-list/.ws-side-foot for one long list. */
		side?: Snippet;
		/** Extra items on the right of the output's header. */
		outputTools?: Snippet;
		/** A strip under the output, e.g. a tester that reads the generated file. */
		outputFoot?: Snippet;
		/** Something to show in place of the text, e.g. a rendered preview; shown while showBody is true. */
		outputBody?: Snippet;
		showBody?: boolean;
		/** Status bar items after the state. */
		status?: Snippet;
		notes?: Snippet;
	} = $props();

	let wrap = $state(untrack(() => wrapLines));
	let copied = $state(false);
	let editor = $state<ReturnType<typeof LineEditor>>();

	function save() {
		if (!output) return;
		const url = URL.createObjectURL(new Blob([output], { type: mime }));
		const a = Object.assign(document.createElement('a'), { href: url, download: fileName });
		a.click();
		URL.revokeObjectURL(url);
	}
	async function copy() {
		if (!output) return;
		try {
			await navigator.clipboard.writeText(output);
			copied = true;
			setTimeout(() => (copied = false), 1400);
		} catch {
			copied = false;
		}
	}
	function onkeydown(e: KeyboardEvent) {
		if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's') {
			e.preventDefault();
			save();
		}
	}

	const bytes = $derived(new TextEncoder().encode(output).length);
	const size = (b: number) => (b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1024 / 1024).toFixed(2)} MB`);
	const lines = $derived(output ? output.replace(/\n$/, '').split('\n').length : 0);
</script>

<svelte:window {onkeydown} />

<div class="ws">
	<div class="ws-menubar" role="toolbar" aria-label={name}>
		<div class="ws-group">
			{#if actions}
				{@render actions()}
				<span class="ws-sep" aria-hidden="true"></span>
			{/if}
			<button type="button" class="ws-mb" onclick={save} disabled={!output} title="Download {fileName} (Ctrl+S)">
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" /></svg>
				Save
			</button>
			<button type="button" class="ws-mb" onclick={copy} disabled={!output} title="Copy the output">
				{#if copied}
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" /></svg>
				{:else}
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 5.5V3.5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M3.5 5.5h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1z" /></svg>
				{/if}
				<span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
			</button>
			<span class="ws-sep" aria-hidden="true"></span>
			<button type="button" class="ws-mb" onclick={() => editor?.openFind()} disabled={!output || (showBody && !!outputBody)} title="Find in the output (Ctrl+F in the editor)">
				<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5 14 14" /></svg>
				Find
			</button>
		</div>
		<div class="ws-group ws-options">
			{@render options?.()}
			<label class="switch"><input type="checkbox" bind:checked={wrap} /> Wrap lines</label>
		</div>
	</div>

	<div class="body" class:solo={!side} style:--side-w="{sideWidth}px">
		{#if side}<aside class="side ws-side" aria-label={sideLabel}>{@render side()}</aside>{/if}

		<section class="ws-pane" aria-labelledby="{id}-out-label">
			<div class="ws-pane-head">
				<span id="{id}-out-label" class="ws-label">{outputLabel}</span>
				<span class="ws-file">{fileName}</span>
				{@render outputTools?.()}
			</div>
			{#if showBody && outputBody}
				<div class="custom">{@render outputBody()}</div>
			{:else}
				<LineEditor bind:this={editor} id="{id}-out" {lang} value={output} readonly {wrap} label={outputLabel} {placeholder} />
			{/if}
			{#if outputFoot}
				<div class="foot">{@render outputFoot()}</div>
			{/if}
		</section>
	</div>

	<footer class="ws-status">
		<span class="ws-state" class:ok={!!output}>
			<span class="ws-dot" aria-hidden="true"></span>
			{output ? (okLabel ?? 'Ready') : idleLabel}
		</span>
		{#if output}<span class="ws-counts">{lines.toLocaleString()} {lines === 1 ? 'line' : 'lines'} · {size(bytes)}</span>{/if}
		{@render status?.()}
		<span class="ws-local">Made in this tab · nothing is uploaded</span>
	</footer>
</div>

{#if notes}
	<div class="ws-notes">
		<div class="notes">{@render notes()}</div>
	</div>
{/if}

<style>
	/* Settings on the left, the generated file filling the rest. */
	.body {
		display: grid;
		grid-template-columns: var(--side-w, 300px) minmax(0, 1fr);
		flex: 1;
		min-height: 0;
	}
	.body.solo {
		grid-template-columns: minmax(0, 1fr);
	}
	.side {
		border-right: 1px solid var(--line);
		background: var(--well);
	}
	.custom {
		flex: 1;
		min-height: 0;
		overflow: auto;
	}
	.foot {
		flex: none;
		border-top: 1px solid var(--line);
		background: var(--card);
	}
	@media (max-width: 960px) {
		.body {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: auto minmax(0, 1fr);
		}
		.side {
			max-height: 40%;
			border-right: 0;
			border-bottom: 1px solid var(--line);
		}
	}
</style>
