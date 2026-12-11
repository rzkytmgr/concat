<script lang="ts">
	import { chunkPages, describePages, parsePageRanges } from '@concat/core';
	import { zipSync } from 'fflate';
	import type { PDFDocument } from 'pdf-lib';
	import FileDrop, { type PickedFile } from '#lib/components/FileDrop.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { download } from '#lib/download.js';
	import { formatBytes } from '#lib/image/client.js';
	import { loadPdf, pdfLib, pdfName, savePdf } from '#lib/pdf.js';

	type Mode = 'each' | 'every' | 'ranges' | 'extract';

	let source = $state<{ name: string; size: number; doc: PDFDocument; pages: number } | null>(null);
	let loadError = $state('');
	let loading = $state(false);
	let mode = $state<Mode>('ranges');
	let every = $state(2);
	let ranges = $state('');
	let working = $state(false);
	let failure = $state('');

	async function open(picked: PickedFile[]) {
		const p = picked[0];
		if (!p) return;
		loadError = '';
		failure = '';
		loading = true;
		try {
			const doc = await loadPdf(new Uint8Array(await p.file.arrayBuffer()), p.file.name);
			source = { name: p.file.name, size: p.file.size, doc, pages: doc.getPageCount() };
			const half = Math.ceil(source.pages / 2);
			ranges = source.pages > 1 ? `1-${half}, ${half + 1}-` : '1';
			every = Math.min(Math.max(2, every), Math.max(1, source.pages));
		} catch (e) {
			source = null;
			loadError = e instanceof Error ? e.message : String(e);
		} finally {
			loading = false;
		}
	}

	const plan = $derived.by((): { parts: number[][]; error?: string } => {
		if (!source) return { parts: [] };
		const n = source.pages;
		if (mode === 'each') return { parts: chunkPages(n, 1) };
		if (mode === 'every') {
			if (!(every >= 1)) return { parts: [], error: 'Choose how many pages go in each part.' };
			return { parts: chunkPages(n, every) };
		}
		const r = parsePageRanges(ranges, n);
		if (r.error) return { parts: [], error: r.error };
		return { parts: mode === 'extract' ? [r.groups.flat()] : r.groups };
	});

	const base = $derived(source ? pdfName(source.name) : 'document');
	const partName = (pages: number[], i: number) =>
		mode === 'extract'
			? `${base}-pages-${describePages(pages).replace(/, /g, '_')}.pdf`
			: plan.parts.length === 1
				? `${base}-part.pdf`
				: `${base}-${String(i + 1).padStart(String(plan.parts.length).length, '0')}${pages.length === 1 ? `-p${pages[0]}` : `-p${pages[0]}-${pages[pages.length - 1]}`}.pdf`;

	async function build(pages: number[]): Promise<Blob> {
		const { PDFDocument } = await pdfLib();
		const out = await PDFDocument.create();
		const copied = await out.copyPages(source!.doc, pages.map((p) => p - 1));
		for (const page of copied) out.addPage(page);
		out.setProducer('concat');
		return savePdf(out);
	}

	async function saveOne(i: number) {
		failure = '';
		working = true;
		try {
			download(partName(plan.parts[i], i), await build(plan.parts[i]));
		} catch (e) {
			failure = e instanceof Error ? e.message : String(e);
		} finally {
			working = false;
		}
	}

	async function saveAll() {
		failure = '';
		working = true;
		try {
			if (plan.parts.length === 1) {
				download(partName(plan.parts[0], 0), await build(plan.parts[0]));
				return;
			}
			const files: Record<string, [Uint8Array, { level: 0 }]> = {};
			for (const [i, pages] of plan.parts.entries()) {
				files[partName(pages, i)] = [new Uint8Array(await (await build(pages)).arrayBuffer()), { level: 0 }];
			}
			download(`${base}-split.zip`, new Blob([zipSync(files) as Uint8Array<ArrayBuffer>], { type: 'application/zip' }));
		} catch (e) {
			failure = e instanceof Error ? e.message : String(e);
		} finally {
			working = false;
		}
	}
</script>

<FileDrop
	accept=".pdf,application/pdf"
	onfiles={open}
	compact={!!source}
	title={source ? 'Open another PDF' : 'Choose a PDF, drop it here, or paste'}
	hint="The file is split in this tab and never uploaded."
/>
{#if loading}<p class="hint-line">Reading…</p>{/if}
{#if loadError}<p class="notice is-error" role="alert">{loadError}</p>{/if}

{#if source}
	<div class="toolbar top">
		<Segmented
			label="How to split"
			bind:value={mode}
			options={[
				{ value: 'ranges', label: 'By ranges' },
				{ value: 'every', label: 'Every N pages' },
				{ value: 'each', label: 'Every page' },
				{ value: 'extract', label: 'Extract pages' }
			]}
		/>
	</div>

	<div class="layout">
		<section class="card" aria-labelledby="ps-src">
			<div class="card-head">
				<h2 class="card-title" id="ps-src">{source.name}</h2>
				<span class="hint">{source.pages} {source.pages === 1 ? 'page' : 'pages'} · {formatBytes(source.size)}</span>
			</div>
			<div class="card-body form">
				{#if mode === 'ranges' || mode === 'extract'}
					<div class="field">
						<label class="field-label" for="ps-ranges">{mode === 'ranges' ? 'One part per range' : 'Pages to keep'}</label>
						<input id="ps-ranges" class="input is-data" class:invalid={!!plan.error} bind:value={ranges} spellcheck="false" autocomplete="off" placeholder="1-3, 4-8, 9-" />
						<span class="field-help">
							{mode === 'ranges'
								? 'Separate parts with commas: 1-3, 4-8, 9- makes three files.'
								: 'All listed pages go into one file, in the order you type them.'}
						</span>
					</div>
				{:else if mode === 'every'}
					<div class="field">
						<label class="field-label" for="ps-every">Pages in each part</label>
						<input id="ps-every" class="input" type="number" min="1" max={source.pages} bind:value={every} />
						<span class="field-help">The last part gets whatever is left.</span>
					</div>
				{:else}
					<p class="plain">Each of the {source.pages} pages becomes its own PDF.</p>
				{/if}
				{#if plan.error}<p class="bad">{plan.error}</p>{/if}
			</div>
		</section>

		<section class="card" aria-labelledby="ps-out">
			<div class="card-head">
				<h2 class="card-title" id="ps-out">Result</h2>
				<span class="hint">{plan.parts.length} {plan.parts.length === 1 ? 'file' : 'files'}</span>
				<div class="card-actions">
					<button type="button" class="btn primary" onclick={saveAll} disabled={working || !plan.parts.length}>
						{working ? 'Working…' : plan.parts.length > 1 ? 'Download all (.zip)' : 'Download PDF'}
					</button>
				</div>
			</div>
			{#if failure}<p class="notice is-error inset" role="alert">{failure}</p>{/if}
			<ol class="parts">
				{#each plan.parts as pages, i (i)}
					<li>
						<span class="pname">{partName(pages, i)}</span>
						<span class="pages">{pages.length === 1 ? `page ${pages[0]}` : `${pages.length} pages: ${describePages(pages)}`}</span>
						<button type="button" class="btn quiet sm" onclick={() => saveOne(i)} disabled={working} aria-label="Download {partName(pages, i)}" title="Download this part">
							<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" /></svg>
						</button>
					</li>
				{:else}
					<li class="none">Nothing to save yet.</li>
				{/each}
			</ol>
		</section>
	</div>
{/if}

<div class="notes">
	<p>
		Pages are copied exactly, so text stays selectable and images keep their quality. Ranges work like a print dialog:
		<code>5-</code> runs to the last page, <code>-3</code> means pages 1 to 3, and <code>last</code> is the final page.
	</p>
	<p>
		A part can still be close to the size of the whole file when its pages share large fonts or images with the rest.
		Bookmarks and form fields aren’t kept. Password-protected PDFs need to be unlocked first.
	</p>
</div>

<style>
	.top {
		margin-top: 20px;
	}
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: stretch;
	}
	.layout > .card {
		display: flex;
		flex-direction: column;
		min-height: 300px;
	}
	.card-head .card-title {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.plain {
		margin: 0;
		font-size: 14.5px;
		color: var(--muted);
	}
	.bad {
		margin: 0;
		font-size: 13.5px;
		color: var(--danger);
	}
	.input.invalid {
		border-color: var(--danger);
	}
	.hint-line {
		margin: 14px 2px 0;
		font-size: 14px;
		color: var(--muted);
	}
	.notice {
		margin-top: 16px;
	}
	.notice.inset {
		margin: 12px 20px 0;
	}
	.parts {
		flex: 1;
		max-height: 460px;
		margin: 0;
		padding: 6px 0;
		overflow-y: auto;
		list-style: none;
	}
	.parts li {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 44px;
		padding: 0 12px 0 20px;
	}
	.parts li + li {
		border-top: 1px solid var(--line);
	}
	.pname {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		font-family: var(--font-mono);
		font-size: 13px;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.pages {
		font-size: 13px;
		color: var(--muted);
		white-space: nowrap;
	}
	.btn.sm svg {
		width: 15px;
		height: 15px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.none {
		justify-content: center;
		padding: 24px !important;
		font-size: 14px;
		color: var(--muted);
	}
	@media (max-width: 900px) {
		.layout {
			grid-template-columns: 1fr;
		}
	}
</style>
