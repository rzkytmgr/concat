<script lang="ts">
	import { onMount, tick } from 'svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { download } from '#lib/download.js';
	import { loadJson, saveJson, uid } from '#lib/storage.js';

	interface Doc {
		id: string;
		name: string;
		text: string;
	}
	interface Saved {
		docs: Doc[];
		active: string;
		wrap: boolean;
		mono: boolean;
		size: 'sm' | 'md' | 'lg';
		tabKey: boolean;
	}

	const MAX_FILE = 5 * 1024 * 1024;
	const blank = (n: number): Doc => ({ id: uid(), name: `Untitled ${n}`, text: '' });

	const first = blank(1);
	let docs = $state<Doc[]>([first]);
	let active = $state(first.id);
	let wrap = $state(true);
	let mono = $state(false);
	let size = $state<'sm' | 'md' | 'lg'>('md');
	let tabKey = $state(true);

	let ready = $state(false);
	let status = $state<'saved' | 'saving' | 'failed'>('saved');
	let notice = $state('');
	let renaming = $state<string | null>(null);
	let dragging = $state(false);
	let caret = $state({ line: 1, col: 1 });

	let area: HTMLTextAreaElement | undefined = $state();
	let fileInput: HTMLInputElement | undefined = $state();

	const doc = $derived(docs.find((d) => d.id === active) ?? docs[0]);

	const isSaved = (v: unknown): v is Saved => {
		const s = v as Saved;
		return !!s && Array.isArray(s.docs) && s.docs.length > 0 && s.docs.every((d) => typeof d?.id === 'string' && typeof d.text === 'string' && typeof d.name === 'string');
	};

	onMount(() => {
		const s = loadJson<Saved | null>('editor', null, (v): v is Saved | null => isSaved(v));
		if (s) {
			docs = s.docs;
			active = s.docs.some((d) => d.id === s.active) ? s.active : s.docs[0].id;
			wrap = s.wrap ?? true;
			mono = s.mono ?? false;
			size = s.size ?? 'md';
			tabKey = s.tabKey ?? true;
		}
		ready = true;
	});

	let timer: ReturnType<typeof setTimeout> | undefined;
	$effect(() => {
		const snapshot: Saved = { docs: $state.snapshot(docs), active, wrap, mono, size, tabKey };
		if (!ready) return;
		status = 'saving';
		clearTimeout(timer);
		timer = setTimeout(() => (status = saveJson('editor', snapshot) ? 'saved' : 'failed'), 400);
		return () => clearTimeout(timer);
	});

	function newTab(name?: string, text = '') {
		const n = docs.length + 1;
		const d = { ...blank(n), ...(name ? { name } : {}), text };
		docs.push(d);
		active = d.id;
		tick().then(() => area?.focus());
	}

	function close(id: string) {
		const d = docs.find((x) => x.id === id);
		if (!d) return;
		if (d.text.trim() && !confirm(`Close “${d.name}”? Its text is deleted from this browser.`)) return;
		const i = docs.findIndex((x) => x.id === id);
		docs.splice(i, 1);
		if (docs.length === 0) docs.push(blank(1));
		if (active === id) active = docs[Math.max(0, i - 1)].id;
	}

	const fileName = (d: Doc) => {
		const base = d.name.trim().replace(/[\\/:*?"<>|]+/g, '-') || 'untitled';
		return /\.[a-z0-9]{1,6}$/i.test(base) ? base : `${base}.txt`;
	};

	async function open(files: FileList | File[] | null) {
		notice = '';
		for (const f of Array.from(files ?? [])) {
			if (f.size > MAX_FILE) {
				notice = `“${f.name}” is larger than 5 MB, which is more than this browser can keep.`;
				continue;
			}
			const text = await f.text();
			if (text.includes('\u0000') || (text.match(/�/g)?.length ?? 0) > 8) {
				notice = `“${f.name}” doesn’t look like a text file.`;
				continue;
			}
			if (!doc.text && /^Untitled \d+$/.test(doc.name)) {
				doc.name = f.name;
				doc.text = text;
			} else newTab(f.name, text);
		}
		if (fileInput) fileInput.value = '';
	}

	function updateCaret() {
		if (!area) return;
		const before = area.value.slice(0, area.selectionStart);
		const lines = before.split('\n');
		caret = { line: lines.length, col: lines.at(-1)!.length + 1 };
	}

	let escaped = false;
	function onkeydown(e: KeyboardEvent) {
		if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
			e.preventDefault();
			download(fileName(doc), doc.text);
			return;
		}
		if (e.key === 'Escape') {
			escaped = true;
			return;
		}
		if (e.key === 'Tab' && tabKey && !escaped && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && area) {
			e.preventDefault();
			area.setRangeText('\t', area.selectionStart, area.selectionEnd, 'end');
			doc.text = area.value;
		}
		escaped = false;
	}

	function rename() {
		renaming = doc.id;
	}

	const words = $derived(doc.text.trim() ? doc.text.trim().split(/\s+/).length : 0);
	const lines = $derived(doc.text ? doc.text.split('\n').length : 1);
	const bytes = $derived(new TextEncoder().encode(doc.text).length);
</script>

<div class="ws" class:dragging>
	<div class="ws-menubar" role="toolbar" aria-label="Text editor">
		<div class="ws-group">
			<button type="button" class="ws-mb" onclick={() => newTab()} title="Open a new empty tab">
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9" /></svg>
				New
			</button>
			<button type="button" class="ws-mb" onclick={() => fileInput?.click()} title="Open text files, each in its own tab">
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4.5v8a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-6a1 1 0 0 0-1-1H8L6.5 3.5h-3a1 1 0 0 0-1 1z" /></svg>
				Open
			</button>
			<button type="button" class="ws-mb" onclick={() => download(fileName(doc), doc.text)} disabled={!doc.text} title="Download this tab as {fileName(doc)} (Ctrl+S)">
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" /></svg>
				Save
			</button>
			<span class="ws-sep" aria-hidden="true"></span>
			<button type="button" class="ws-mb" onclick={rename} title="Rename this tab (or double-click it)">
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10.5 3.5l2 2-7 7H3.5v-2z" /></svg>
				Rename
			</button>
			<button type="button" class="ws-mb" onclick={() => close(doc.id)} title="Close this tab">
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></svg>
				Close
			</button>
			<input bind:this={fileInput} type="file" accept=".txt,.md,.csv,.json,.log,.yml,.yaml,.xml,.html,.css,.js,.ts,text/*" multiple hidden onchange={(e) => open(e.currentTarget.files)} />
		</div>
		<div class="ws-group ws-options">
			<span class="opt-label" aria-hidden="true">Size</span>
			<Segmented
				label="Text size"
				size="sm"
				bind:value={size}
				options={[
					{ value: 'sm', label: 'S' },
					{ value: 'md', label: 'M' },
					{ value: 'lg', label: 'L' }
				]}
			/>
			<label class="switch"><input type="checkbox" bind:checked={mono} /> Monospace</label>
			<label class="switch" title="The Tab key inserts a tab; press Esc first to move focus out instead"><input type="checkbox" bind:checked={tabKey} /> Tab key</label>
			<label class="switch"><input type="checkbox" bind:checked={wrap} /> Wrap lines</label>
		</div>
	</div>

	<div class="tabs" role="tablist" aria-label="Documents">
		{#each docs as d (d.id)}
			<div class="tab" class:on={d.id === active}>
				{#if renaming === d.id}
					<!-- svelte-ignore a11y_autofocus -->
					<input
						class="rename"
						bind:value={d.name}
						autofocus
						onblur={() => ((d.name = d.name.trim() || 'Untitled'), (renaming = null))}
						onkeydown={(e) => (e.key === 'Enter' || e.key === 'Escape') && e.currentTarget.blur()}
						aria-label="Document name"
					/>
				{:else}
					<button
						type="button"
						role="tab"
						class="tab-name"
						aria-selected={d.id === active}
						onclick={() => (active = d.id)}
						ondblclick={() => (renaming = d.id)}
						title="Double-click to rename"
					>
						{d.name}
					</button>
				{/if}
				<button type="button" class="tab-x" onclick={() => close(d.id)} aria-label="Close {d.name}">
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 5l6 6M11 5l-6 6" /></svg>
				</button>
			</div>
		{/each}
		<button type="button" class="tab-new" onclick={() => newTab()} aria-label="New tab" title="New tab">
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9" /></svg>
		</button>
	</div>

	{#if notice}
		<div class="ws-alert" role="alert">
			<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 5v3.5M8 11h.01" /></svg>
			<p>{notice}</p>
			<button type="button" class="ws-link" onclick={() => (notice = '')}>Dismiss</button>
		</div>
	{/if}

	<textarea
		bind:this={area}
		bind:value={doc.text}
		class="text size-{size}"
		class:mono
		class:nowrap={!wrap}
		spellcheck="true"
		placeholder="Start typing, or drop text files here. Everything is saved in this browser as you go."
		aria-label="Text of {doc.name}"
		{onkeydown}
		onkeyup={updateCaret}
		onclick={updateCaret}
		onselect={updateCaret}
		ondragover={(e) => (e.preventDefault(), (dragging = true))}
		ondragleave={() => (dragging = false)}
		ondrop={(e) => {
			if (!e.dataTransfer?.files.length) return;
			e.preventDefault();
			dragging = false;
			open(e.dataTransfer.files);
		}}
	></textarea>
	{#if dragging}<div class="drop" aria-hidden="true">Drop text files to open them</div>{/if}

	<footer class="ws-status">
		<span class="ws-state" class:ok={status === 'saved'} class:bad={status === 'failed'}>
			<span class="ws-dot" aria-hidden="true"></span>
			{status === 'saved' ? 'Saved in this browser' : status === 'saving' ? 'Saving…' : 'Not saved: browser storage is full or blocked'}
		</span>
		<span class="ws-counts">
			<span>Ln {caret.line}, Col {caret.col}</span>
			<span>{lines.toLocaleString()} {lines === 1 ? 'line' : 'lines'}</span>
			<span>{words.toLocaleString()} {words === 1 ? 'word' : 'words'}</span>
			<span>{doc.text.length.toLocaleString()} chars</span>
			<span>{bytes.toLocaleString()} B</span>
		</span>
		<span class="ws-local">Nothing is uploaded</span>
	</footer>
</div>

<div class="ws-notes">
	<div class="notes">
		<p>
			Every tab is saved to this browser’s local storage a moment after you stop typing, and comes back when you return.
			Nothing is uploaded. Clearing site data, or a private window, loses it, so download anything you want to keep:
			<kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>S</kbd> downloads the current tab, named after the tab (with <code>.txt</code>
			added if the name has no extension).
		</p>
		<p>
			Open or drop text files of any kind (.txt, .md, .csv, .json, code) up to 5 MB each. Browsers give a site about 5 MB
			of storage in total, so very large documents may not save; the status bar says when that happens. With “Tab key” on,
			press <kbd>Esc</kbd> and then <kbd>Tab</kbd> to move focus out of the editor.
		</p>
	</div>
</div>

<style>
	svg {
		width: 15px;
		height: 15px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.tab-name:focus-visible,
	.tab-x:focus-visible,
	.tab-new:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	/* Document tabs, like a browser's: the open one joins the page below it. */
	.tabs {
		display: flex;
		align-items: flex-end;
		gap: 2px;
		flex: none;
		height: 38px;
		padding: 0 12px;
		border-bottom: 1px solid var(--line);
		background: var(--well);
		overflow-x: auto;
		scrollbar-width: thin;
	}
	.tab {
		display: flex;
		align-items: center;
		flex: none;
		max-width: 220px;
		height: 31px;
		margin-bottom: -1px;
		border: 1px solid transparent;
		border-bottom: 0;
		border-radius: var(--radius-sm) var(--radius-sm) 0 0;
	}
	.tab:hover:not(.on) {
		background: var(--hover-soft);
	}
	.tab.on {
		border-color: var(--line);
		background: var(--card);
	}
	.tab-name {
		min-width: 0;
		height: 100%;
		padding: 0 4px 0 12px;
		border: 0;
		background: none;
		font: inherit;
		font-size: 13px;
		color: var(--muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		cursor: pointer;
	}
	.tab.on .tab-name {
		color: var(--text);
		font-weight: 600;
	}
	.rename {
		width: 160px;
		margin: 0 4px 0 6px;
		padding: 3px 6px;
		border: 1px solid var(--line-strong);
		border-radius: 5px;
		background: var(--card);
		font: inherit;
		font-size: 13px;
		color: var(--text);
	}
	.tab-x {
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		margin-right: 5px;
		padding: 0;
		border: 0;
		border-radius: 4px;
		background: none;
		color: var(--faint);
		cursor: pointer;
	}
	.tab-x svg {
		width: 12px;
		height: 12px;
	}
	.tab-x:hover {
		background: var(--hover);
		color: var(--text);
	}
	.tab-new {
		display: grid;
		place-items: center;
		flex: none;
		width: 28px;
		height: 28px;
		margin: 0 0 2px 4px;
		padding: 0;
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		color: var(--muted);
		cursor: pointer;
	}
	.tab-new:hover {
		background: var(--hover-soft);
		color: var(--text);
	}
	/* With wrapping on, prose stays in a readable column in the middle of the wide editor. */
	.text {
		display: block;
		flex: 1;
		min-height: 0;
		width: 100%;
		padding: 28px max(24px, calc((100% - 860px) / 2)) 48px;
		border: 0;
		background: var(--card);
		color: var(--text);
		font-family: var(--font-sans);
		line-height: 1.7;
		resize: none;
		outline: none;
		tab-size: 4;
	}
	.text.mono {
		font-family: var(--font-mono);
	}
	.text.nowrap {
		padding-inline: 24px;
		white-space: pre;
		overflow-x: auto;
	}
	.size-sm {
		font-size: 13.5px;
	}
	.size-md {
		font-size: 15.5px;
	}
	.size-lg {
		font-size: 18px;
	}
	.drop {
		position: absolute;
		inset: 86px 0 30px;
		display: grid;
		place-items: center;
		border: 2px dashed var(--line-strong);
		background: color-mix(in srgb, var(--card) 85%, transparent);
		font-size: 14px;
		font-weight: 500;
		pointer-events: none;
	}
</style>
