<script lang="ts">
	import { composite, decodeDib, encodePng, formatLabel, pngSize, readIco, sniff, writeIco, type IcoEntry, type Pixels } from '@concat/core';
	import { zipSync } from 'fflate';
	import CopyButton from '#lib/components/CopyButton.svelte';
	import ImageDrop from '#lib/components/ImageDrop.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { download } from '#lib/download.js';
	import { encodeImage, formatBytes, readFile, resizeImage, baseName } from '#lib/image/client.js';
	import { loadSource } from '#lib/image/source.js';
	import type { Decoded } from '#lib/image/types.js';

	let mode = $state<'make' | 'open'>('make');
	let error = $state('');

	const allSizes = [16, 24, 32, 48, 64, 128, 256];
	let srcFile = $state<File | null>(null);
	let srcBytes = $state.raw<Uint8Array | null>(null);
	let src = $state.raw<Decoded | null>(null);
	let sizes = $state<number[]>([16, 32, 48, 256]);
	let fit = $state<'pad' | 'crop'>('pad');
	let made = $state<{ size: number; png: Uint8Array<ArrayBuffer>; url: string; asIs: boolean }[]>([]);
	let busy = $state(false);

	async function openSource(files: File[]) {
		error = '';
		try {
			const bytes = await readFile(files[0]);
			src = await loadSource(files[0]);
			srcBytes = bytes;
			srcFile = files[0];
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
	}

	function square(p: Pixels): Pixels {
		if (p.width === p.height) return p;
		const s = fit === 'pad' ? Math.max(p.width, p.height) : Math.min(p.width, p.height);
		const out: Pixels = { width: s, height: s, data: new Uint8ClampedArray(s * s * 4) };
		return composite(out, p, (s - p.width) / 2, (s - p.height) / 2);
	}

	$effect(() => {
		if (!src) return;
		const wanted = [...sizes].sort((a, b) => a - b);
		void fit;
		const source = src;
		const bytes = srcBytes;
		let cancelled = false;
		(async () => {
			busy = true;
			const sq = square({ width: source.width, height: source.height, data: source.data });
			const out: typeof made = [];
			for (const size of wanted) {
				let png: Uint8Array<ArrayBuffer>;
				let asIs = false;
				if (bytes && sniff(bytes) === 'png' && source.width === size && source.height === size && pngSize(bytes).width === size) {
					png = new Uint8Array(bytes);
					asIs = true;
				} else {
					const px = sq.width === size ? sq : await resizeImage(sq, size, size);
					png = (await encodeImage(px, { format: 'png', quality: 100, lossless: true, fullChroma: true, effort: 3 })).bytes;
				}
				out.push({ size, png, url: URL.createObjectURL(new Blob([png], { type: 'image/png' })), asIs });
			}
			if (cancelled) return out.forEach((o) => URL.revokeObjectURL(o.url));
			made.forEach((o) => URL.revokeObjectURL(o.url));
			made = out;
			busy = false;
		})().catch((e) => ((error = String(e)), (busy = false)));
		return () => (cancelled = true);
	});

	const ico = $derived(made.length ? writeIco(made.map((m) => ({ width: m.size, height: m.size, data: m.png }))) : null);
	const snippet = '<link rel="icon" href="/favicon.ico" sizes="any">';

	let icoName = $state('');
	let entries = $state<{ e: IcoEntry; png: Uint8Array<ArrayBuffer>; url: string }[]>([]);

	async function openIco(files: File[]) {
		error = '';
		try {
			const bytes = await readFile(files[0]);
			const list = readIco(bytes);
			const out: typeof entries = [];
			for (const e of list) {
				const png = e.format === 'png' ? new Uint8Array(e.data) : encodePng(decodeDib(e.data, 0, { ico: true }), 9);
				out.push({ e, png, url: URL.createObjectURL(new Blob([png], { type: 'image/png' })) });
			}
			entries.forEach((x) => URL.revokeObjectURL(x.url));
			entries = out;
			icoName = files[0].name;
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
	}
	const entryName = (x: (typeof entries)[number], i: number) => `${baseName(icoName)}-${x.e.width}x${x.e.height}${entries.filter((y) => y.e.width === x.e.width).length > 1 ? `-${i + 1}` : ''}.png`;
	function zipEntries() {
		const files: Record<string, Uint8Array> = {};
		entries.forEach((x, i) => (files[entryName(x, i)] = x.png));
		download(`${baseName(icoName)}-png.zip`, new Blob([zipSync(files, { level: 0 })], { type: 'application/zip' }));
	}
</script>

<div class="toolbar">
	<Segmented label="Mode" bind:value={mode} options={[{ value: 'make', label: 'Make an .ico' }, { value: 'open', label: 'Open an .ico' }]} />
</div>
{#if error}<p class="notice is-error" role="alert">{error}</p>{/if}

{#if mode === 'make'}
	<div class="layout">
		<section class="card" aria-labelledby="fi-src">
			<div class="card-head"><h2 class="card-title" id="fi-src">Source</h2></div>
			<div class="card-body stack">
				<ImageDrop onfiles={openSource} compact={!!src} title={src ? `${srcFile?.name} · ${formatLabel[src.format]} · ${src.width} × ${src.height} · choose another` : 'Choose a square image, ideally 256 px or larger'} />
				<fieldset>
					<legend class="field-label">Sizes inside the .ico</legend>
					<div class="sizes">
						{#each allSizes as s (s)}
							<label class="size"><input type="checkbox" bind:group={sizes} value={s} /> {s}</label>
						{/each}
					</div>
					<span class="field-help">16, 32 and 48 cover browser tabs and Windows; 256 is used for large icons.</span>
				</fieldset>
				{#if src && src.width !== src.height}
					<div class="field">
						<span class="field-label">The image isn’t square</span>
						<Segmented label="Make it square by" size="sm" bind:value={fit} options={[{ value: 'pad', label: 'Adding transparent space' }, { value: 'crop', label: 'Cutting the edges' }]} />
					</div>
				{/if}
			</div>
		</section>

		<section class="card" aria-labelledby="fi-out">
			<div class="card-head">
				<h2 class="card-title" id="fi-out">favicon.ico</h2>
				{#if ico}<span class="hint">{made.length} sizes · {formatBytes(ico.length)}</span>{/if}
				<div class="card-actions">
					<button type="button" class="btn primary" disabled={!ico || busy} onclick={() => ico && download('favicon.ico', new Blob([ico], { type: 'image/x-icon' }))}>Download .ico</button>
				</div>
			</div>
			<div class="card-body">
				{#if made.length}
					<div class="previews">
						{#each made as m (m.size)}
							<figure>
								<div class="px" style:width="{Math.max(m.size, 32)}px" style:height="{Math.max(m.size, 32)}px"><img src={m.url} alt="{m.size} pixel icon" width={m.size} height={m.size} /></div>
								<figcaption>{m.size}×{m.size}<br /><button type="button" class="link" onclick={() => download(`favicon-${m.size}.png`, new Blob([m.png], { type: 'image/png' }))}>PNG</button>{m.asIs ? ' · as is' : ''}</figcaption>
							</figure>
						{/each}
					</div>
					<div class="snippet">
						<code>{snippet}</code>
						<CopyButton value={snippet} label="Copy" />
					</div>
				{:else}
					<p class="empty">{busy ? 'Making icons…' : 'Choose an image and at least one size.'}</p>
				{/if}
			</div>
		</section>
	</div>
{:else}
	<ImageDrop onfiles={openIco} accept=".ico,image/x-icon,image/vnd.microsoft.icon" compact={entries.length > 0} title={entries.length ? 'Open another .ico' : 'Choose an .ico file, or drop it here'} />
	{#if entries.length}
		<section class="card list" aria-labelledby="fi-entries">
			<div class="card-head">
				<h2 class="card-title" id="fi-entries">{icoName}</h2>
				<span class="hint">{entries.length} {entries.length === 1 ? 'image' : 'images'}</span>
				<div class="card-actions"><button type="button" class="btn quiet" onclick={zipEntries}>Download all as PNG (.zip)</button></div>
			</div>
			<ul>
				{#each entries as x, i (i)}
					<li>
						<div class="px"><img src={x.url} alt="{x.e.width} by {x.e.height} icon" style:max-width="64px" /></div>
						<div class="info">
							<strong>{x.e.width} × {x.e.height}</strong>
							<span>{x.e.bpp}-bit · stored as {x.e.format === 'png' ? 'PNG (saved byte for byte)' : 'bitmap (converted to PNG without loss)'} · {formatBytes(x.png.length)}</span>
						</div>
						<button type="button" class="btn" onclick={() => download(entryName(x, i), new Blob([x.png], { type: 'image/png' }))}>Download PNG</button>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
{/if}

<div class="notes">
	<p>
		An .ico is a small container holding the same icon at several sizes; the browser or Windows picks the one that fits.
		Each size here is scaled from your image with Lanczos and stored as PNG inside the .ico, which every browser and
		Windows since Vista read. If your source is a PNG that already has one of the chosen sizes, that file is stored
		unchanged.
	</p>
	<p>
		Opening an .ico lists everything inside it. PNG entries are extracted exactly as stored. Older bitmap entries (with
		their 1-bit transparency mask) are decoded here and written as PNG, so nothing is lost either way.
	</p>
</div>

<style>
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: start;
	}
	.stack {
		display: flex;
		flex-direction: column;
		gap: 18px;
	}
	fieldset {
		margin: 0;
		padding: 0;
		border: 0;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.sizes {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 16px;
	}
	.size {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 14px;
		font-variant-numeric: tabular-nums;
	}
	.previews {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 18px;
	}
	figure {
		margin: 0;
		text-align: center;
	}
	.px {
		display: grid;
		place-items: center;
		background: repeating-conic-gradient(var(--hover) 0 25%, var(--card) 0 50%) 0 0 / 8px 8px;
		border-radius: 4px;
	}
	.px img {
		image-rendering: pixelated;
	}
	figcaption {
		margin-top: 6px;
		font-size: 12px;
		color: var(--faint);
		line-height: 1.5;
	}
	.link {
		padding: 0;
		border: 0;
		background: none;
		font: inherit;
		color: var(--text);
		text-decoration: underline;
		cursor: pointer;
	}
	.snippet {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-top: 20px;
		padding: 10px 12px;
		border-radius: var(--radius-sm);
		background: var(--well);
	}
	.snippet code {
		flex: 1;
		font-size: 13px;
		overflow-wrap: anywhere;
	}
	.empty {
		margin: 24px 0;
		text-align: center;
		color: var(--faint);
	}
	.list {
		margin-top: 20px;
	}
	ul {
		margin: 0;
		padding: 6px 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 10px 20px;
	}
	li .px {
		width: 72px;
		height: 72px;
		flex: none;
	}
	.info {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 2px;
		font-size: 13px;
		color: var(--muted);
	}
	.info strong {
		font-size: 15px;
		color: var(--text);
	}
	@media (max-width: 1000px) {
		.layout {
			grid-template-columns: 1fr;
		}
	}
</style>
