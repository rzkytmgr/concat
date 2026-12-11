<script lang="ts">
	import { onMount } from 'svelte';
	import { exifOrientation, readMetadata, sniff } from '@concat/core';
	import FileDrop, { type PickedFile } from '#lib/components/FileDrop.svelte';
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { download } from '#lib/download.js';
	import { formatBytes } from '#lib/image/client.js';
	import { pdfLib, savePdf } from '#lib/pdf.js';

	interface Pic {
		id: number;
		file: File;
		url: string;
		width: number;
		height: number;
		error?: string;
	}

	type Size = 'fit' | 'a4' | 'letter' | 'a5' | 'legal';
	type Orient = 'auto' | 'portrait' | 'landscape';

	const sizes: Record<Exclude<Size, 'fit'>, [number, number]> = {
		a4: [595.28, 841.89],
		letter: [612, 792],
		a5: [419.53, 595.28],
		legal: [612, 1008]
	};

	let pics = $state<Pic[]>([]);
	let size = $state<Size>('a4');
	let orient = $state<Orient>('auto');
	let margin = $state(24);
	let name = $state('images');
	let working = $state(false);
	let failure = $state('');
	let saved = $state<number | null>(null);
	let dragId = $state<number | null>(null);
	let nextId = 1;

	async function add(picked: PickedFile[]) {
		saved = null;
		for (const p of picked) {
			const url = URL.createObjectURL(p.file);
			pics.push({ id: nextId++, file: p.file, url, width: 0, height: 0 });
			const live = pics[pics.length - 1];
			try {
				const bmp = await createImageBitmap(p.file, { imageOrientation: 'from-image' });
				live.width = bmp.width;
				live.height = bmp.height;
				bmp.close();
			} catch {
				live.error = 'This image can’t be read by the browser. Use JPEG, PNG, WebP or GIF.';
			}
		}
		if (name === 'images' && pics.length) name = pics[0].file.name.replace(/\.[^.]+$/, '') || 'images';
	}

	function remove(id: number) {
		const p = pics.find((x) => x.id === id);
		if (p) URL.revokeObjectURL(p.url);
		pics = pics.filter((x) => x.id !== id);
		saved = null;
	}

	function move(id: number, by: number) {
		const i = pics.findIndex((x) => x.id === id);
		const j = i + by;
		if (i < 0 || j < 0 || j >= pics.length) return;
		const next = [...pics];
		[next[i], next[j]] = [next[j], next[i]];
		pics = next;
		saved = null;
	}

	function dropOn(id: number) {
		if (dragId === null || dragId === id) return;
		const next = [...pics];
		const [moved] = next.splice(next.findIndex((x) => x.id === dragId), 1);
		next.splice(next.findIndex((x) => x.id === id), 0, moved);
		pics = next;
		dragId = null;
		saved = null;
	}

	async function viaCanvas(file: File, type: 'image/jpeg' | 'image/png'): Promise<Uint8Array> {
		const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
		const canvas = new OffscreenCanvas(bmp.width, bmp.height);
		const ctx = canvas.getContext('2d')!;
		if (type === 'image/jpeg') {
			ctx.fillStyle = '#fff';
			ctx.fillRect(0, 0, bmp.width, bmp.height);
		}
		ctx.drawImage(bmp, 0, 0);
		bmp.close();
		const blob = await canvas.convertToBlob({ type, quality: 0.92 });
		return new Uint8Array(await blob.arrayBuffer());
	}

	function pageFor(w: number, h: number): [number, number] {
		if (size === 'fit') return [w * 0.75 + margin * 2, h * 0.75 + margin * 2];
		const [a, b] = sizes[size];
		const landscape = orient === 'landscape' || (orient === 'auto' && w > h);
		return landscape ? [b, a] : [a, b];
	}

	async function build() {
		failure = '';
		working = true;
		try {
			const { PDFDocument } = await pdfLib();
			const doc = await PDFDocument.create();
			for (const p of pics.filter((x) => !x.error)) {
				const bytes = new Uint8Array(await p.file.arrayBuffer());
				const kind = sniff(bytes);
				let image;
				if (kind === 'jpeg') {
					let upright = true;
					try {
						upright = exifOrientation(readMetadata(bytes).exif) === 1;
					} catch {
						upright = true;
					}
					image = await doc.embedJpg(upright ? bytes : await viaCanvas(p.file, 'image/jpeg'));
				} else if (kind === 'png') {
					try {
						image = await doc.embedPng(bytes);
					} catch {
						image = await doc.embedPng(await viaCanvas(p.file, 'image/png'));
					}
				} else {
					image = await doc.embedPng(await viaCanvas(p.file, 'image/png'));
				}
				const [pw, ph] = pageFor(image.width, image.height);
				const page = doc.addPage([pw, ph]);
				const room = { w: pw - margin * 2, h: ph - margin * 2 };
				const k = size === 'fit' ? 0.75 : Math.min(room.w / image.width, room.h / image.height);
				const w = image.width * k;
				const h = image.height * k;
				page.drawImage(image, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
			}
			doc.setProducer('concat');
			doc.setTitle(name.trim() || 'images');
			const blob = await savePdf(doc);
			saved = blob.size;
			download(`${(name.trim() || 'images').replace(/[\\/:*?"<>|]+/g, '-')}.pdf`, blob);
		} catch (e) {
			failure = e instanceof Error ? e.message : String(e);
		} finally {
			working = false;
		}
	}

	const usable = $derived(pics.filter((p) => !p.error));
	const total = $derived(usable.reduce((n, p) => n + p.file.size, 0));

	onMount(() => () => pics.forEach((p) => URL.revokeObjectURL(p.url)));
</script>

<FileDrop
	multiple
	accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif"
	onfiles={add}
	compact={pics.length > 0}
	title={pics.length ? 'Add more images' : 'Choose images, drop them here, or paste'}
	hint="JPEG, PNG, WebP or GIF. One image per page, in the order shown. Nothing is uploaded."
/>

{#if pics.length}
	<div class="opts">
		<div class="field name">
			<label class="field-label" for="ip-name">File name</label>
			<input id="ip-name" class="input" bind:value={name} spellcheck="false" autocomplete="off" />
		</div>
		<div class="field">
			<label class="field-label" for="ip-size">Page size</label>
			<Dropdown
				id="ip-size"
				variant="field"
				label="Page size"
				bind:value={size}
				onchange={() => (saved = null)}
				options={[
					{ value: 'a4', label: 'A4', note: '210 × 297 mm' },
					{ value: 'letter', label: 'US Letter', note: '8.5 × 11 in' },
					{ value: 'a5', label: 'A5', note: '148 × 210 mm' },
					{ value: 'legal', label: 'US Legal', note: '8.5 × 14 in' },
					{ value: 'fit', label: 'Same as the image', note: 'Each page fits its picture at 96 dpi' }
				]}
			/>
		</div>
		<div class="field">
			<label class="field-label" for="ip-orient">Orientation</label>
			<Dropdown
				id="ip-orient"
				variant="field"
				label="Orientation"
				disabled={size === 'fit'}
				bind:value={orient}
				onchange={() => (saved = null)}
				options={[
					{ value: 'auto', label: 'Follow each image' },
					{ value: 'portrait', label: 'Portrait' },
					{ value: 'landscape', label: 'Landscape' }
				]}
			/>
		</div>
		<div class="field">
			<label class="field-label" for="ip-margin">Margin</label>
			<Dropdown
				id="ip-margin"
				variant="field"
				label="Margin"
				bind:value={margin}
				onchange={() => (saved = null)}
				options={[
					{ value: 0, label: 'None' },
					{ value: 12, label: 'Small', note: 'About 4 mm' },
					{ value: 24, label: 'Normal', note: 'About 8 mm' },
					{ value: 48, label: 'Wide', note: 'About 17 mm' }
				]}
			/>
		</div>
		<button type="button" class="btn primary go" onclick={build} disabled={working || !usable.length}>
			{working ? 'Building…' : 'Create PDF'}
		</button>
	</div>
	{#if failure}<p class="notice is-error" role="alert">{failure}</p>{/if}

	<section class="card" aria-labelledby="ip-pages">
		<div class="card-head">
			<h2 class="card-title" id="ip-pages">Pages</h2>
			<span class="hint">
				{usable.length} {usable.length === 1 ? 'image' : 'images'}, {formatBytes(total)}{saved !== null ? ` → PDF ${formatBytes(saved)}` : ''}
			</span>
			<div class="card-actions">
				<button type="button" class="btn quiet" onclick={() => (pics.forEach((p) => URL.revokeObjectURL(p.url)), (pics = []), (saved = null))}>Clear</button>
			</div>
		</div>
		<ol class="grid">
			{#each pics as p, n (p.id)}
				{@const [pw, ph] = p.width ? pageFor(p.width, p.height) : [595, 842]}
				<li
					class:dragging={dragId === p.id}
					draggable="true"
					ondragstart={() => (dragId = p.id)}
					ondragend={() => (dragId = null)}
					ondragover={(e) => e.preventDefault()}
					ondrop={() => dropOn(p.id)}
				>
					<div class="stage">
						<div class="page" style:aspect-ratio="{pw} / {ph}" style:--pad="{(margin / pw) * 100}%">
							{#if p.error}
								<span class="bad">{p.error}</span>
							{:else}
								<img src={p.url} alt="" draggable="false" />
							{/if}
						</div>
					</div>
					<div class="bar">
						<span class="label" title={p.file.name}>{n + 1}. {p.file.name}</span>
						<div class="tools">
							<button type="button" class="ib" onclick={() => move(p.id, -1)} disabled={n === 0} aria-label="Move {p.file.name} earlier">
								<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.5 5.5 8l4.5 4.5" /></svg>
							</button>
							<button type="button" class="ib" onclick={() => move(p.id, 1)} disabled={n === pics.length - 1} aria-label="Move {p.file.name} later">
								<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" /></svg>
							</button>
							<button type="button" class="ib" onclick={() => remove(p.id)} aria-label="Remove {p.file.name}">
								<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
							</button>
						</div>
					</div>
				</li>
			{/each}
		</ol>
	</section>
{/if}

<div class="notes">
	<p>
		JPEG photos go into the PDF byte for byte, so there is no extra quality loss and the PDF is about as big as the photos
		themselves. The exception is a photo that relies on its EXIF orientation to stand upright: that one is turned and saved
		again at high quality, otherwise it would come out sideways.
	</p>
	<p>
		PNG is kept lossless. WebP, GIF and other formats the browser can open are converted to PNG first, which can make
		them larger. Only the first frame of an animated GIF is used. HEIC photos need the Image converter first.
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
	.opts .field {
		width: 190px;
	}
	.opts .name {
		flex: 1;
		min-width: 180px;
		max-width: 300px;
	}
	.go {
		margin-left: auto;
		height: 40px;
	}
	.notice {
		margin: 0 0 16px;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
		gap: 16px;
		margin: 0;
		padding: 20px;
		list-style: none;
	}
	.grid li {
		display: flex;
		flex-direction: column;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--card);
		overflow: hidden;
		cursor: grab;
	}
	.grid li.dragging {
		opacity: 0.4;
	}
	.stage {
		display: grid;
		place-items: center;
		height: 200px;
		padding: 14px;
		background: var(--well);
	}
	.page {
		display: grid;
		place-items: center;
		max-width: 100%;
		max-height: 100%;
		height: 100%;
		padding: var(--pad);
		background: #fff;
		box-shadow:
			0 1px 3px rgb(0 0 0 / 0.18),
			0 0 0 1px rgb(0 0 0 / 0.06);
		box-sizing: border-box;
	}
	.page img {
		max-width: 100%;
		max-height: 100%;
		object-fit: contain;
	}
	.bad {
		padding: 8px;
		font-size: 12px;
		color: var(--danger);
		text-align: center;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 6px 6px 6px 12px;
		border-top: 1px solid var(--line);
	}
	.label {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		font-size: 13px;
		text-overflow: ellipsis;
		white-space: nowrap;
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
	@media (max-width: 760px) {
		.go {
			margin-left: 0;
		}
	}
</style>
