<script lang="ts">
	import { onMount } from 'svelte';
	import type { PDFDocument } from 'pdf-lib';
		import FileDrop, { type PickedFile } from '#lib/components/FileDrop.svelte';
	import { download } from '#lib/download.js';
	import { formatBytes } from '#lib/image/client.js';
	import { loadPdf, openForThumbs, type ThumbSource, pdfLib, pdfName, renderThumb, savePdf } from '#lib/pdf.js';

	interface Tile {
		index: number;
		turn: number;
		base: number;
		removed: boolean;
		thumb?: string;
		landscape: boolean;
	}

	let source = $state<{ name: string; size: number; doc: PDFDocument } | null>(null);
	let tiles = $state<Tile[]>([]);
	let loadError = $state('');
	let loading = $state(false);
	let working = $state(false);
	let failure = $state('');
	let saved = $state<number | null>(null);
	let dragFrom = $state<number | null>(null);
	let dropAt = $state<number | null>(null);
	let view: ThumbSource | null = null;
	let generation = 0;

	const kept = $derived(tiles.filter((t) => !t.removed).length);
	const changed = $derived(tiles.some((t, i) => t.removed || t.turn % 360 !== 0 || t.index !== i));

	function clearThumbs() {
		for (const t of tiles) if (t.thumb) URL.revokeObjectURL(t.thumb);
	}

	async function open(picked: PickedFile[]) {
		const p = picked[0];
		if (!p) return;
		loadError = '';
		failure = '';
		saved = null;
		loading = true;
		const gen = ++generation;
		try {
			const bytes = new Uint8Array(await p.file.arrayBuffer());
			const doc = await loadPdf(bytes, p.file.name);
			clearThumbs();
			view?.close();
			view = null;
			source = { name: p.file.name, size: p.file.size, doc };
			tiles = doc.getPages().map((page, index) => {
				const base = ((page.getRotation().angle % 360) + 360) % 360;
				const { width, height } = page.getSize();
				return { index, turn: 0, base, removed: false, landscape: base % 180 === 0 ? width > height : height > width };
			});
			loading = false;
			view = await openForThumbs(bytes);
			for (let i = 0; i < tiles.length; i++) {
				if (gen !== generation) return;
				const tile = tiles.find((t) => t.index === i);
				if (!tile) continue;
				try {
					tile.thumb = await renderThumb(view, i + 1, 150);
				} catch {
					tile.thumb = undefined;
				}
			}
		} catch (e) {
			source = null;
			tiles = [];
			loadError = e instanceof Error ? e.message : String(e);
		} finally {
			loading = false;
		}
	}

	function rotate(pos: number, by: number) {
		tiles[pos].turn += by;
		saved = null;
	}

	function rotateAll(by: number) {
		for (const t of tiles) if (!t.removed) t.turn += by;
		saved = null;
	}

	function shift(pos: number, by: number) {
		const to = pos + by;
		if (to < 0 || to >= tiles.length) return;
		const next = [...tiles];
		[next[pos], next[to]] = [next[to], next[pos]];
		tiles = next;
		saved = null;
	}

	function drop(to: number) {
		if (dragFrom === null) return;
		const next = [...tiles];
		const [moved] = next.splice(dragFrom, 1);
		next.splice(to > dragFrom ? to - 1 : to, 0, moved);
		tiles = next;
		dragFrom = dropAt = null;
		saved = null;
	}

	function reset() {
		tiles = [...tiles].sort((a, b) => a.index - b.index).map((t) => ({ ...t, turn: 0, removed: false }));
		saved = null;
	}

	async function save() {
		if (!source) return;
		failure = '';
		working = true;
		try {
			const { PDFDocument, degrees } = await pdfLib();
			const out = await PDFDocument.create();
			const keep = tiles.filter((t) => !t.removed);
			const pages = await out.copyPages(source.doc, keep.map((t) => t.index));
			pages.forEach((page, i) => {
				const angle = (((keep[i].base + keep[i].turn) % 360) + 360) % 360;
				page.setRotation(degrees(angle));
				out.addPage(page);
			});
			out.setProducer('concat');
			const title = source.doc.getTitle();
			if (title) out.setTitle(title);
			const blob = await savePdf(out);
			saved = blob.size;
			download(`${pdfName(source.name)}-edited.pdf`, blob);
		} catch (e) {
			failure = e instanceof Error ? e.message : String(e);
		} finally {
			working = false;
		}
	}

	onMount(() => () => {
		generation++;
		clearThumbs();
		view?.close();
	});
</script>

<FileDrop
	accept=".pdf,application/pdf"
	onfiles={open}
	compact={!!source}
	title={source ? 'Open another PDF' : 'Choose a PDF, drop it here, or paste'}
	hint="Pages are drawn and rearranged in this tab. The file is never uploaded."
/>
{#if loading}<p class="hint-line">Reading…</p>{/if}
{#if loadError}<p class="notice is-error" role="alert">{loadError}</p>{/if}

{#if source}
	<div class="opts">
		<p class="sum">
			<strong>{source.name}</strong>
			<span>{kept} of {tiles.length} {tiles.length === 1 ? 'page' : 'pages'} kept · {formatBytes(source.size)}{saved !== null ? ` → ${formatBytes(saved)}` : ''}</span>
		</p>
		<button type="button" class="btn quiet" onclick={() => rotateAll(-90)}>Rotate all left</button>
		<button type="button" class="btn quiet" onclick={() => rotateAll(90)}>Rotate all right</button>
		<button type="button" class="btn quiet" onclick={() => ((tiles = [...tiles].reverse()), (saved = null))}>Reverse order</button>
		<button type="button" class="btn quiet" onclick={reset} disabled={!changed}>Reset</button>
		<button type="button" class="btn primary" onclick={save} disabled={working || kept === 0}>{working ? 'Saving…' : 'Save PDF'}</button>
	</div>
	{#if failure}<p class="notice is-error" role="alert">{failure}</p>{/if}
	{#if kept === 0}<p class="notice" role="status">Every page is marked for removal. Restore at least one to save.</p>{/if}

	<ol class="grid" ondragover={(e) => e.preventDefault()}>
		{#each tiles as t, pos (t.index)}
			<li
				class:removed={t.removed}
				class:dragging={dragFrom === pos}
				class:before={dropAt === pos && dragFrom !== null && dragFrom !== pos && dragFrom !== pos - 1}
				draggable="true"
				ondragstart={(e) => {
					dragFrom = pos;
					e.dataTransfer?.setData('text/plain', String(pos));
				}}
				ondragend={() => (dragFrom = dropAt = null)}
				ondragover={(e) => {
					e.preventDefault();
					const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
					dropAt = e.clientX > r.left + r.width / 2 ? pos + 1 : pos;
				}}
				ondrop={(e) => {
					e.preventDefault();
					if (dropAt !== null) drop(dropAt);
				}}
			>
				<div class="sheet">
					<div class="paper" class:wide={t.landscape} style:rotate="{t.turn}deg">
						{#if t.thumb}<img src={t.thumb} alt="Page {t.index + 1}" draggable="false" />{:else}<span class="wait"></span>{/if}
					</div>
					{#if t.removed}<span class="gone">Removed</span>{/if}
				</div>
				<div class="bar">
					<span class="label">
						{pos + 1}{#if t.index !== pos}<small> (was {t.index + 1})</small>{/if}
					</span>
					<div class="tools">
						<button type="button" class="ib" onclick={() => rotate(pos, -90)} aria-label="Rotate page {t.index + 1} left" title="Rotate left">
							<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 6.5A5 5 0 1 1 4 11M3.5 2.5v4h4" /></svg>
						</button>
						<button type="button" class="ib" onclick={() => rotate(pos, 90)} aria-label="Rotate page {t.index + 1} right" title="Rotate right">
							<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M12.5 6.5A5 5 0 1 0 12 11M12.5 2.5v4h-4" /></svg>
						</button>
						<button type="button" class="ib" onclick={() => shift(pos, -1)} disabled={pos === 0} aria-label="Move page {t.index + 1} earlier" title="Move earlier">
							<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.5 5.5 8l4.5 4.5" /></svg>
						</button>
						<button type="button" class="ib" onclick={() => shift(pos, 1)} disabled={pos === tiles.length - 1} aria-label="Move page {t.index + 1} later" title="Move later">
							<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" /></svg>
						</button>
						<button
							type="button"
							class="ib"
							class:danger={!t.removed}
							onclick={() => ((t.removed = !t.removed), (saved = null))}
							aria-pressed={t.removed}
							aria-label={t.removed ? `Restore page ${t.index + 1}` : `Remove page ${t.index + 1}`}
							title={t.removed ? 'Restore' : 'Remove'}
						>
							{#if t.removed}
								<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5 6.5 11.5 12.5 4.5" /></svg>
							{:else}
								<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5" /></svg>
							{/if}
						</button>
					</div>
				</div>
			</li>
		{/each}
	</ol>
{/if}

<div class="notes">
	<p>
		Drag a page to move it, or use the arrows under it. Rotation is saved as a page setting, the same way a PDF reader’s
		rotate command does it, so nothing is re-rendered and text stays selectable. Removed pages stay visible here until you
		save, so you can change your mind.
	</p>
	<p>
		Thumbnails are drawn with PDF.js in this tab. A few rare image types (JPEG 2000 and JBIG2 scans) may show as blank
		thumbnails, but they are still copied into the saved file untouched. Bookmarks and form fields aren’t kept.
	</p>
</div>

<style>
	.opts {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 10px 8px;
		margin: 20px 0;
	}
	.sum {
		display: flex;
		flex-direction: column;
		gap: 2px;
		flex: 1;
		min-width: 220px;
		margin: 0;
		font-size: 13.5px;
		color: var(--muted);
	}
	.sum strong {
		overflow: hidden;
		font-size: 15px;
		color: var(--text);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.opts .primary {
		margin-left: 8px;
	}
	.hint-line {
		margin: 14px 2px 0;
		font-size: 14px;
		color: var(--muted);
	}
	.notice {
		margin: 0 0 16px;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(176px, 1fr));
		gap: 16px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.grid li {
		position: relative;
		display: flex;
		flex-direction: column;
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--card);
		cursor: grab;
		transition:
			border-color 0.12s ease,
			opacity 0.12s ease;
	}
	.grid li:hover {
		border-color: var(--line-strong);
	}
	.grid li.dragging {
		opacity: 0.4;
	}
	.grid li.before::before {
		content: '';
		position: absolute;
		top: 8px;
		bottom: 8px;
		left: -10px;
		width: 3px;
		border-radius: 2px;
		background: var(--accent);
	}
	.sheet {
		position: relative;
		display: grid;
		place-items: center;
		height: 210px;
		padding: 14px;
		border-radius: var(--radius-lg) var(--radius-lg) 0 0;
		background: var(--well);
		overflow: hidden;
	}
	.paper {
		display: grid;
		place-items: center;
		width: 120px;
		height: 160px;
		transition: rotate 0.2s ease;
	}
	.paper.wide {
		width: 150px;
		height: 112px;
	}
	.paper img {
		max-width: 100%;
		max-height: 100%;
		box-shadow:
			0 1px 3px rgb(0 0 0 / 0.18),
			0 0 0 1px rgb(0 0 0 / 0.06);
		background: #fff;
	}
	.wait {
		width: 100%;
		height: 100%;
		border-radius: 3px;
		background: linear-gradient(100deg, var(--card) 30%, var(--hover) 50%, var(--card) 70%) 0 0 / 300% 100%;
		animation: shimmer 1.2s linear infinite;
	}
	@keyframes shimmer {
		to {
			background-position: -150% 0;
		}
	}
	.removed .paper {
		opacity: 0.25;
		filter: grayscale(1);
	}
	.gone {
		position: absolute;
		padding: 4px 10px;
		border-radius: 999px;
		background: var(--danger);
		color: #fff;
		font-size: 12.5px;
		font-weight: 600;
	}
	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 4px;
		padding: 6px 6px 6px 12px;
		border-top: 1px solid var(--line);
	}
	.label {
		font-size: 13.5px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.label small {
		font-weight: 400;
		color: var(--faint);
	}
	.tools {
		display: flex;
	}
	.ib {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		padding: 0;
		border: 0;
		border-radius: 6px;
		background: none;
		color: var(--muted);
		cursor: pointer;
	}
	.ib:hover:not(:disabled) {
		background: var(--hover);
		color: var(--text);
	}
	.ib.danger:hover {
		color: var(--danger);
	}
	.ib:disabled {
		opacity: 0.35;
		cursor: default;
	}
	.ib svg {
		width: 15px;
		height: 15px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
