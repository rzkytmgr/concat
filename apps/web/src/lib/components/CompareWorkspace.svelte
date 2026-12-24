<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import LineEditor from './LineEditor.svelte';
	import type { CodeLang } from '#lib/highlight.js';

	// The full-window layout for tools that compare two inputs (see workspaceTools in site.ts):
	// a menu bar, the two inputs side by side with line numbers and find, the comparison under
	// them, and a status bar. Each side can be opened from a file or dropped on. A side's error
	// with "line N, column M" in it marks that line. Looks like Workspace on purpose.
	type Side = 'left' | 'right';

	let {
		id,
		name,
		left = $bindable(''),
		right = $bindable(''),
		lang = 'plain',
		leftLabel = 'Original',
		rightLabel = 'Changed',
		leftPlaceholder = 'Paste the original here, or drop a file',
		rightPlaceholder = 'Paste the changed version here, or drop a file',
		leftError = '',
		rightError = '',
		accept = 'text/plain',
		sample,
		resultLabel = 'Changes',
		status,
		extra = '',
		copyText = '',
		copyLabel = 'Copy',
		saveFile,
		wrapLines = false,
		options,
		paneTools,
		resultTools,
		result,
		notes
	}: {
		id: string;
		/** Tool name, for the menu bar's accessible label. */
		name: string;
		left?: string;
		right?: string;
		lang?: CodeLang;
		leftLabel?: string;
		rightLabel?: string;
		leftPlaceholder?: string;
		rightPlaceholder?: string;
		/** Why a side can't be read, shown under that side. */
		leftError?: string;
		rightError?: string;
		/** File types for Open, as for <input type="file" accept>. */
		accept?: string;
		/** Texts for the Sample button; no button without it. */
		sample?: { left: string; right: string };
		resultLabel?: string;
		/** The status bar's first item. */
		status: { tone: 'idle' | 'ok' | 'same' | 'bad'; text: string };
		/** Extra status bar text after the counts. */
		extra?: string;
		/** What the menu bar's Copy copies (e.g. a patch); disabled when empty. */
		copyText?: string;
		copyLabel?: string;
		/** What Save downloads; no Save button without it. Disabled when its text is empty. */
		saveFile?: { text: string; name: string; mime: string };
		wrapLines?: boolean;
		/** The tool's own controls, on the right of the menu bar. */
		options?: Snippet;
		/** Extra controls in a side's header, e.g. Format. */
		paneTools?: Snippet<[Side]>;
		/** Controls in the comparison's header, after its label. */
		resultTools?: Snippet;
		/** The comparison itself. */
		result: Snippet;
		/** Notes shown under the workspace at reading width. */
		notes?: Snippet;
	} = $props();

	let wrap = $state(untrack(() => wrapLines));
	let files = $state<Record<Side, string | undefined>>({ left: undefined, right: undefined });
	let dragging = $state<Side>();
	let copied = $state(false);
	let copyTimer: ReturnType<typeof setTimeout> | undefined;
	// Ctrl+O and Find go to the side that was used last.
	let active = $state<Side>('left');

	let picker: HTMLInputElement;
	let pickFor: Side = 'left';
	const areas = $state<Record<Side, HTMLTextAreaElement | undefined>>({ left: undefined, right: undefined });
	const editors = $state<Record<Side, ReturnType<typeof LineEditor> | undefined>>({ left: undefined, right: undefined });

	const lineOf = (error: string) => {
		const m = /line (\d+),? column (\d+)/i.exec(error);
		return m ? { line: Number(m[1]), col: Number(m[2]) } : undefined;
	};
	const errors = $derived({ left: lineOf(leftError), right: lineOf(rightError) });

	const lines = (s: string) => (s ? s.split('\n').length : 0);
	const count = (s: string) => `${lines(s).toLocaleString()} ${lines(s) === 1 ? 'line' : 'lines'}`;

	function set(side: Side, text: string) {
		if (side === 'left') left = text;
		else right = text;
	}
	async function load(side: Side, file: File) {
		set(side, await file.text());
		files[side] = file.name;
		active = side;
	}
	function open(side: Side) {
		pickFor = side;
		picker.click();
	}
	function onpick(e: Event) {
		const file = (e.currentTarget as HTMLInputElement).files?.[0];
		if (file) load(pickFor, file);
		(e.currentTarget as HTMLInputElement).value = '';
	}
	function ondrop(side: Side, e: DragEvent) {
		e.preventDefault();
		dragging = undefined;
		const file = e.dataTransfer?.files[0];
		if (file) load(side, file);
	}

	function save() {
		if (!saveFile?.text) return;
		const url = URL.createObjectURL(new Blob([saveFile.text], { type: saveFile.mime }));
		const a = Object.assign(document.createElement('a'), { href: url, download: saveFile.name });
		a.click();
		URL.revokeObjectURL(url);
	}
	async function copy() {
		if (!copyText) return;
		try {
			await navigator.clipboard.writeText(copyText);
			copied = true;
			clearTimeout(copyTimer);
			copyTimer = setTimeout(() => (copied = false), 1400);
		} catch {
			copied = false;
		}
	}
	function swap() {
		[left, right] = [right, left];
		files = { left: files.right, right: files.left };
	}
	function clear() {
		left = '';
		right = '';
		files = { left: undefined, right: undefined };
		areas.left?.focus();
	}
	function loadSample() {
		if (!sample) return;
		files = { left: undefined, right: undefined };
		left = sample.left;
		right = sample.right;
	}
	function jumpTo(side: Side) {
		const at = errors[side];
		const area = areas[side];
		if (!at || !area) return;
		const text = side === 'left' ? left : right;
		const offset = text.split('\n').slice(0, at.line - 1).join('\n').length + (at.line > 1 ? 1 : 0) + at.col - 1;
		area.focus();
		area.setSelectionRange(offset, offset + 1);
	}

	function onkeydown(e: KeyboardEvent) {
		if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
		const key = e.key.toLowerCase();
		if (key === 'o') {
			e.preventDefault();
			open(active);
		} else if (key === 's' && saveFile) {
			e.preventDefault();
			save();
		}
	}
</script>

<svelte:window {onkeydown} />

{#snippet pane(side: Side, label: string, placeholder: string, error: string)}
	<section
		class="ws-pane"
		aria-labelledby="{id}-{side}-label"
		onfocusin={() => (active = side)}
		ondragover={(e) => {
			e.preventDefault();
			dragging = side;
		}}
		ondragleave={() => (dragging = undefined)}
		ondrop={(e) => ondrop(side, e)}
	>
		<div class="ws-pane-head">
			<label class="ws-label" id="{id}-{side}-label" for="{id}-{side}">{label}</label>
			{#if files[side]}<span class="ws-file" title={files[side]}>{files[side]}</span>{/if}
			<span class="push"></span>
			{@render paneTools?.(side)}
			<button type="button" class="link" onclick={() => open(side)} title="Open a file into this side">Open</button>
		</div>
		{#if side === 'left'}
			<LineEditor bind:this={editors.left} id="{id}-left" {lang} bind:value={left} bind:textarea={areas.left} {wrap} errorLine={errors.left?.line} {placeholder} />
		{:else}
			<LineEditor bind:this={editors.right} id="{id}-right" {lang} bind:value={right} bind:textarea={areas.right} {wrap} errorLine={errors.right?.line} {placeholder} />
		{/if}
		{#if error}
			<div class="pane-error" role="alert">
				<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 5v3.5M8 11h.01" /></svg>
				<p>{error}</p>
				{#if errors[side]}<button type="button" class="link" onclick={() => jumpTo(side)}>Go to line {errors[side]?.line}</button>{/if}
			</div>
		{/if}
		{#if dragging === side}
			<div class="ws-drop" aria-hidden="true">Drop a file to open it as the {label.toLowerCase()}</div>
		{/if}
	</section>
{/snippet}

<div class="ws">
	<div class="ws-menubar" role="toolbar" aria-label={name}>
		<div class="ws-group">
			<button type="button" class="ws-mb" onclick={() => open(active)} title="Open a file into the side you used last (Ctrl+O)">
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4.5v8a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-6a1 1 0 0 0-1-1H8L6.5 3.5h-3a1 1 0 0 0-1 1z" /></svg>
				Open
			</button>
			{#if saveFile}
				<button type="button" class="ws-mb" onclick={save} disabled={!saveFile.text} title="Download {saveFile.name} (Ctrl+S)">
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" /></svg>
					Save
				</button>
			{/if}
			<button type="button" class="ws-mb" onclick={copy} disabled={!copyText} title={copyLabel}>
				{#if copied}
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" /></svg>
				{:else}
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 5.5V3.5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M3.5 5.5h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1z" /></svg>
				{/if}
				<span aria-live="polite">{copied ? 'Copied' : copyLabel}</span>
			</button>
			<span class="ws-sep" aria-hidden="true"></span>
			<button type="button" class="ws-mb" onclick={() => editors[active]?.openFind()} title="Find in the side you used last (Ctrl+F in either editor)">
				<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5 14 14" /></svg>
				Find
			</button>
			<button type="button" class="ws-mb" onclick={swap} disabled={!left && !right} title="Swap the two sides">
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5.5h10M10.5 3 13 5.5 10.5 8M13 10.5H3M5.5 8 3 10.5 5.5 13" /></svg>
				Swap
			</button>
			<span class="ws-sep" aria-hidden="true"></span>
			{#if sample}<button type="button" class="ws-mb" onclick={loadSample} title="Load a small example">Sample</button>{/if}
			<button type="button" class="ws-mb" onclick={clear} disabled={!left && !right}>Clear</button>
			<input bind:this={picker} type="file" {accept} hidden onchange={onpick} />
		</div>

		<div class="ws-group ws-options">
			{@render options?.()}
			<label class="switch"><input type="checkbox" bind:checked={wrap} /> Wrap lines</label>
		</div>
	</div>

	<div class="body">
		<div class="panes">
			{@render pane('left', leftLabel, leftPlaceholder, leftError)}
			{@render pane('right', rightLabel, rightPlaceholder, rightError)}
		</div>
		<section class="result" aria-labelledby="{id}-result">
			<div class="result-head">
				<h2 id="{id}-result">{resultLabel}</h2>
				{@render resultTools?.()}
			</div>
			<div class="result-body">{@render result()}</div>
		</section>
	</div>

	<footer class="ws-status">
		<span class="ws-state" class:ok={status.tone === 'ok'} class:same={status.tone === 'same'} class:bad={status.tone === 'bad'}>
			<span class="ws-dot" aria-hidden="true"></span>
			{status.text}
		</span>
		<span class="ws-counts">
			<span>{leftLabel}: {count(left)}</span>
			<span>{rightLabel}: {count(right)}</span>
		</span>
		{#if extra}<span class="ws-extra">{extra}</span>{/if}
		<span class="ws-local">Runs in this tab · nothing is uploaded</span>
	</footer>
</div>

{#if notes}
	<div class="ws-notes">
		<div class="notes">{@render notes()}</div>
	</div>
{/if}

<style>
	.pane-error .link:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	/* Both inputs on top, the comparison below. */
	.body {
		display: grid;
		grid-template-rows: minmax(0, 52fr) minmax(0, 48fr);
		flex: 1;
		min-height: 0;
	}
	.panes {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		min-height: 0;
	}
	.result {
		display: flex;
		flex-direction: column;
		min-height: 0;
		border-top: 1px solid var(--line);
	}
	.result-head {
		display: flex;
		align-items: center;
		gap: 12px;
		height: 38px;
		padding: 0 16px;
		border-bottom: 1px solid var(--line);
		font-size: 12.5px;
		color: var(--muted);
	}
	.result-head h2 {
		margin: 0;
		font-size: inherit;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.result-body {
		flex: 1;
		min-height: 0;
		overflow: auto;
	}
	.result-head :global(.push) {
		margin-left: auto;
	}
	.pane-error {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 7px 16px;
		border-top: 1px solid color-mix(in srgb, #e5484d 35%, transparent);
		background: color-mix(in srgb, #e5484d 8%, transparent);
		font-size: 13px;
	}
	.pane-error p {
		flex: 1;
		min-width: 0;
		margin: 0;
	}
	.pane-error svg {
		flex: none;
		width: 15px;
		height: 15px;
		fill: none;
		stroke: #e5484d;
		stroke-width: 1.6;
		stroke-linecap: round;
	}
	.pane-error .link {
		flex: none;
		padding: 2px 4px;
		border: 0;
		border-radius: 4px;
		background: none;
		font: inherit;
		color: #e5484d;
		cursor: pointer;
	}
	.pane-error .link:hover {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	@media (max-width: 960px) {
		.body {
			grid-template-rows: minmax(0, 60fr) minmax(0, 40fr);
		}
		.panes {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: minmax(0, 1fr) minmax(0, 1fr);
		}
	}
</style>
