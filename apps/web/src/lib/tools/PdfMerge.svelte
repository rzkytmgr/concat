<script lang="ts">
	import { onMount } from 'svelte';
	import { parsePageRanges } from '@concat/core';
	import type { PDFDocument } from 'pdf-lib';
	import FileDrop, { type PickedFile } from '#lib/components/FileDrop.svelte';
	import { download } from '#lib/download.js';
	import { formatBytes } from '#lib/image/client.js';
	import { loadPdf, openForThumbs, type ThumbSource, pdfLib, pdfName, renderThumb, savePdf } from '#lib/pdf.js';

	interface Item {
		id: number;
		name: string;
		size: number;
		bytes?: Uint8Array;
		doc?: PDFDocument;
		pages: number;
		thumb?: string;
		range: string;
		error?: string;
	}

	let items = $state<Item[]>([]);
	let name = $state('merged');
	let working = $state(false);
	let failure = $state('');
	let result = $state<{ pages: number; size: number } | null>(null);
	let nextId = 1;
	let dragId = $state<number | null>(null);

	const picks = (i: Item) => (i.range.trim() ? parsePageRanges(i.range, i.pages) : { groups: [Array.from({ length: i.pages }, (_, k) => k + 1)] });
	const ready = $derived(items.filter((i) => i.doc));
	const problems = $derived(ready.map((i) => picks(i).error).filter(Boolean));
	const totalPages = $derived(ready.reduce((n, i) => n + (picks(i).error ? 0 : picks(i).groups.flat().length), 0));

	async function add(picked: PickedFile[]) {
		result = null;
		for (const p of picked) {
			const item: Item = { id: nextId++, name: p.file.name, size: p.file.size, pages: 0, range: '' };
			items.push(item);
			const live = items[items.length - 1];
			try {
				const bytes = new Uint8Array(await p.file.arrayBuffer());
				const doc = await loadPdf(bytes, p.file.name);
				live.bytes = bytes;
				live.doc = doc;
				live.pages = doc.getPageCount();
				thumb(live);
			} catch (e) {
				live.error = e instanceof Error ? e.message : String(e);
			}
		}
		if (name === 'merged' && items.length) name = `${pdfName(items[0].name)}-merged`;
	}

	async function thumb(item: Item) {
		try {
			const view = await openForThumbs(item.bytes!);
			item.thumb = await renderThumb(view, 1, 72);
			view.close();
		} catch {
			item.thumb = undefined;
		}
	}

	function move(id: number, by: number) {
		const i = items.findIndex((x) => x.id === id);
		const j = i + by;
		if (i < 0 || j < 0 || j >= items.length) return;
		const next = [...items];
		[next[i], next[j]] = [next[j], next[i]];
		items = next;
		result = null;
	}

	function dropOn(id: number) {
		if (dragId === null || dragId === id) return;
		const from = items.findIndex((x) => x.id === dragId);
		const to = items.findIndex((x) => x.id === id);
		const next = [...items];
		const [moved] = next.splice(from, 1);
		next.splice(to, 0, moved);
		items = next;
		dragId = null;
		result = null;
	}

	function remove(id: number) {
		const it = items.find((x) => x.id === id);
		if (it?.thumb) URL.revokeObjectURL(it.thumb);
		items = items.filter((x) => x.id !== id);
		result = null;
	}

	async function merge() {
		failure = '';
		working = true;
		try {
			const { PDFDocument } = await pdfLib();
			const out = await PDFDocument.create();
			for (const item of ready) {
				const pages = picks(item).groups.flat().map((p) => p - 1);
				const copied = await out.copyPages(item.doc!, pages);
				for (const page of copied) out.addPage(page);
			}
			out.setProducer('concat');
			out.setTitle(name.trim() || 'merged');
			const blob = await savePdf(out);
			result = { pages: out.getPageCount(), size: blob.size };
			download(`${(name.trim() || 'merged').replace(/[\\/:*?"<>|]+/g, '-')}.pdf`, blob);
		} catch (e) {
			failure = e instanceof Error ? e.message : String(e);
		} finally {
			working = false;
		}
	}

	onMount(() => () => items.forEach((i) => i.thumb && URL.revokeObjectURL(i.thumb)));
</script>

<FileDrop
	multiple
	accept=".pdf,application/pdf"
	onfiles={add}
	compact={items.length > 0}
	title={items.length ? 'Add more PDFs' : 'Choose PDFs, drop them here, or paste'}
	hint="Add two or more files. They are joined in this tab and never uploaded."
/>

{#if items.length}
	<div class="opts">
		<div class="field name">
			<label class="field-label" for="pm-name">File name</label>
			<input id="pm-name" class="input" bind:value={name} spellcheck="false" autocomplete="off" />
		</div>
		<p class="sum">
			{#if problems.length}
				<span class="bad">Fix the page list marked below.</span>
			{:else}
				{ready.length} {ready.length === 1 ? 'file' : 'files'}, {totalPages} {totalPages === 1 ? 'page' : 'pages'}
				{#if result}<span class="ok"> · saved {formatBytes(result.size)}</span>{/if}
			{/if}
		</p>
		<button type="button" class="btn primary" onclick={merge} disabled={working || ready.length < 1 || problems.length > 0 || totalPages === 0}>
			{working ? 'Merging…' : 'Merge and download'}
		</button>
	</div>
	{#if failure}<p class="notice is-error" role="alert">{failure}</p>{/if}

	<section class="card" aria-labelledby="pm-files">
		<div class="card-head">
			<h2 class="card-title" id="pm-files">Order</h2>
			<span class="hint">Drag rows or use the arrows. Leave “Pages” empty to take every page.</span>
		</div>
		<ol class="rows">
			{#each items as item, n (item.id)}
				{@const err = item.doc && item.range.trim() ? parsePageRanges(item.range, item.pages).error : undefined}
				<li
					class:dragging={dragId === item.id}
					draggable="true"
					ondragstart={() => (dragId = item.id)}
					ondragend={() => (dragId = null)}
					ondragover={(e) => e.preventDefault()}
					ondrop={() => dropOn(item.id)}
				>
					<span class="grip" aria-hidden="true">⋮⋮</span>
					<span class="num">{n + 1}</span>
					<span class="thumb">{#if item.thumb}<img src={item.thumb} alt="" />{/if}</span>
					<div class="info">
						<strong>{item.name}</strong>
						{#if item.error}
							<span class="bad">{item.error}</span>
						{:else if item.doc}
							<span>{item.pages} {item.pages === 1 ? 'page' : 'pages'} · {formatBytes(item.size)}</span>
						{:else}
							<span>Reading…</span>
						{/if}
					</div>
					{#if item.doc}
						<div class="range">
							<input
								class="input is-data"
								class:invalid={!!err}
								bind:value={item.range}
								oninput={() => (result = null)}
								placeholder="All {item.pages}"
								aria-label="Pages to take from {item.name}"
								aria-invalid={!!err}
								spellcheck="false"
								autocomplete="off"
							/>
							{#if err}<span class="bad small">{err}</span>{/if}
						</div>
					{/if}
					<div class="acts">
						<button type="button" class="btn quiet sm" onclick={() => move(item.id, -1)} disabled={n === 0} aria-label="Move {item.name} up">↑</button>
						<button type="button" class="btn quiet sm" onclick={() => move(item.id, 1)} disabled={n === items.length - 1} aria-label="Move {item.name} down">↓</button>
						<button type="button" class="btn quiet sm" onclick={() => remove(item.id)} aria-label="Remove {item.name}">✕</button>
					</div>
				</li>
			{/each}
		</ol>
	</section>
{/if}

<div class="notes">
	<p>
		Pages are copied as they are, so text stays selectable and nothing is re-compressed. “Pages” takes the same forms as
		a print dialog: <code>1-3, 7</code>, <code>5-</code> for page 5 to the end, <code>-2</code> for the first two, or
		<code>4-1</code> to take pages in reverse.
	</p>
	<p>
		Bookmarks, form fields and links between documents aren’t carried over, and password-protected PDFs have to be
		unlocked first. Everything happens in memory in this tab, so very large files may be slow on phones.
	</p>
</div>

<style>
	.opts {
		display: flex;
		align-items: flex-end;
		flex-wrap: wrap;
		gap: 14px 18px;
		margin: 20px 0;
	}
	.opts .name {
		flex: 1;
		min-width: 200px;
		max-width: 360px;
	}
	.sum {
		flex: 1;
		margin: 0 0 10px;
		font-size: 14px;
		color: var(--muted);
	}
	.ok {
		color: var(--success);
	}
	.bad {
		color: var(--danger);
	}
	.small {
		font-size: 12.5px;
	}
	.notice {
		margin: 0 0 16px;
	}
	.rows {
		margin: 0;
		padding: 6px 0;
		list-style: none;
	}
	.rows li {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 14px 10px 10px;
		border-top: 1px solid transparent;
		cursor: grab;
	}
	.rows li + li {
		border-top-color: var(--line);
	}
	.rows li.dragging {
		opacity: 0.45;
	}
	.grip {
		color: var(--faint);
		font-size: 12px;
		letter-spacing: -2px;
	}
	.num {
		width: 20px;
		font-size: 13px;
		color: var(--faint);
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.thumb {
		display: grid;
		place-items: center;
		flex: none;
		width: 42px;
		height: 54px;
		border: 1px solid var(--line);
		border-radius: 4px;
		background: var(--well);
		overflow: hidden;
	}
	.thumb img {
		max-width: 100%;
		max-height: 100%;
	}
	.info {
		display: flex;
		flex-direction: column;
		gap: 3px;
		flex: 1;
		min-width: 0;
		font-size: 13px;
		color: var(--muted);
	}
	.info strong {
		overflow: hidden;
		font-size: 14.5px;
		font-weight: 600;
		color: var(--text);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.range {
		display: flex;
		flex-direction: column;
		gap: 4px;
		width: 190px;
	}
	.range .input {
		height: 36px;
	}
	.input.invalid {
		border-color: var(--danger);
	}
	.acts {
		display: flex;
		gap: 2px;
	}
	@media (max-width: 760px) {
		.rows li {
			flex-wrap: wrap;
		}
		.range {
			order: 5;
			width: 100%;
			padding-left: 86px;
		}
	}
</style>
