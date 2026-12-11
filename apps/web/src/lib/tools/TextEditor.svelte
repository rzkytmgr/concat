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

	const words = $derived(doc.text.trim() ? doc.text.trim().split(/\s+/).length : 0);
	const lines = $derived(doc.text ? doc.text.split('\n').length : 1);
	const bytes = $derived(new TextEncoder().encode(doc.text).length);
</script>

<div class="bar">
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
				<button type="button" class="tab-x" onclick={() => close(d.id)} aria-label="Close {d.name}">✕</button>
			</div>
		{/each}
		<button type="button" class="tab-new" onclick={() => newTab()} aria-label="New tab">+</button>
	</div>
</div>

<section class="card editor-card" class:dragging>
	<div class="card-head">
		<button type="button" class="btn quiet" onclick={() => (renaming = doc.id)}>Rename</button>
		<button type="button" class="btn quiet" onclick={() => fileInput?.click()}>
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 10.5v-8M4.5 6 8 2.5 11.5 6M3 13.5h10" /></svg>
			Open file
		</button>
		<input bind:this={fileInput} type="file" accept=".txt,.md,.csv,.json,.log,.yml,.yaml,.xml,.html,.css,.js,.ts,text/*" multiple hidden onchange={(e) => open(e.currentTarget.files)} />
		<button type="button" class="btn quiet" onclick={() => download(fileName(doc), doc.text)} disabled={!doc.text}>
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" /></svg>
			Download
		</button>
		<div class="card-actions opts">
			<label class="switch"><input type="checkbox" bind:checked={wrap} /> Wrap</label>
			<label class="switch"><input type="checkbox" bind:checked={mono} /> Monospace</label>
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
		</div>
	</div>
	{#if notice}<p class="notice is-error" role="alert">{notice}</p>{/if}
	<textarea
		bind:this={area}
		bind:value={doc.text}
		class="text size-{size}"
		class:mono
		class:nowrap={!wrap}
		spellcheck="true"
		placeholder="Start typing, or drop a text file here. Everything is saved in this browser as you go."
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
	<div class="status">
		<span>Ln {caret.line}, Col {caret.col}</span>
		<span>{lines.toLocaleString()} {lines === 1 ? 'line' : 'lines'}</span>
		<span>{words.toLocaleString()} {words === 1 ? 'word' : 'words'}</span>
		<span>{doc.text.length.toLocaleString()} characters</span>
		<span>{bytes.toLocaleString()} bytes</span>
		<span class="save" class:failed={status === 'failed'}>
			{status === 'saved' ? 'Saved in this browser' : status === 'saving' ? 'Saving…' : 'Not saved: browser storage is full or blocked'}
		</span>
	</div>
</section>

<label class="switch tabkey"><input type="checkbox" bind:checked={tabKey} /> Tab key inserts a tab (press Esc first to move focus out)</label>

<div class="notes">
	<p>
		Every tab is saved to this browser’s local storage a moment after you stop typing, and comes back when you return.
		Nothing is uploaded. Clearing site data, or a private window, loses it, so download anything you want to keep:
		<kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>S</kbd> downloads the current tab, named after the tab (with <code>.txt</code>
		added if the name has no extension).
	</p>
	<p>
		Open or drop text files of any kind (.txt, .md, .csv, .json, code) up to 5 MB each. Browsers give a site about 5 MB
		of storage in total, so very large documents may not save; the status bar says when that happens.
	</p>
</div>

<style>
	.bar {
		margin-bottom: -1px;
		overflow-x: auto;
	}
	.tabs {
		display: flex;
		align-items: flex-end;
		gap: 4px;
		min-width: min-content;
	}
	.tab {
		position: relative;
		display: flex;
		align-items: center;
		max-width: 220px;
		border: 1px solid transparent;
		border-bottom: 0;
		border-radius: var(--radius) var(--radius) 0 0;
		background: var(--hover);
	}
	.tab.on {
		z-index: 1;
		border-color: var(--line);
		background: var(--card);
	}
	.tab-name {
		min-width: 0;
		padding: 10px 6px 10px 14px;
		border: 0;
		background: none;
		font: inherit;
		font-size: 14px;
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
		margin: 5px 4px 5px 8px;
		padding: 4px 6px;
		border: 1px solid var(--line-strong);
		border-radius: 5px;
		background: var(--card);
		font-size: 14px;
	}
	.tab-x {
		padding: 4px 10px 4px 4px;
		border: 0;
		background: none;
		font-size: 11px;
		color: var(--faint);
		cursor: pointer;
	}
	.tab-x:hover {
		color: var(--text);
	}
	.tab-new {
		width: 36px;
		height: 36px;
		margin-bottom: 2px;
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		font-size: 20px;
		color: var(--muted);
		cursor: pointer;
	}
	.tab-new:hover {
		background: var(--hover);
		color: var(--text);
	}
	.editor-card {
		border-top-left-radius: 0;
	}
	.dragging {
		box-shadow: 0 0 0 2px var(--accent);
	}
	.card-head {
		flex-wrap: wrap;
		gap: 6px;
	}
	.opts {
		gap: 16px;
	}
	.text {
		display: block;
		width: 100%;
		min-height: 60vh;
		padding: 20px 24px;
		border: 0;
		background: var(--card);
		color: var(--text);
		font-family: var(--font-sans);
		line-height: 1.7;
		resize: vertical;
		outline: none;
		tab-size: 4;
	}
	.text.mono {
		font-family: var(--font-mono);
	}
	.text.nowrap {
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
	.status {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 20px;
		padding: 10px 24px;
		border-top: 1px solid var(--line);
		font-size: 12.5px;
		color: var(--faint);
		font-variant-numeric: tabular-nums;
	}
	.save {
		margin-left: auto;
	}
	.save.failed {
		color: var(--danger);
	}
	.tabkey {
		margin-top: 14px;
		font-size: 13.5px;
	}
	@media (max-width: 760px) {
		.opts {
			width: 100%;
			margin-left: 0;
		}
		.save {
			margin-left: 0;
		}
	}
</style>
